/**
 * Lead distribution — reliability guarantees (see README § Reliability guarantees):
 * - No duplicate provider per lead (UNIQUE + in-tx Set)
 * - No quota overflow (conditional decrement)
 * - Deterministic round-robin (DB-persisted cursor, no randomness)
 * - Transaction-safe pipeline (single Serializable tx per lead)
 */
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { broadcastDashboard } from "@/lib/realtime";

// ---------------------------------------------------------------------------
// Constants & configuration
// ---------------------------------------------------------------------------

/** Every lead is distributed to exactly three providers. */
export const TOTAL_ASSIGNMENTS_PER_LEAD = 3;

/** Serializable transactions + row locks for concurrent lead creation. */
const TRANSACTION_OPTIONS = {
  isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
  maxWait: 10_000,
  timeout: 30_000,
} as const;

const SERIALIZATION_MAX_RETRIES = 5;
const SERIALIZATION_BASE_DELAY_MS = 15;

function isSerializationFailure(error: unknown): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) {
    return false;
  }
  if (error.code === "P2034") {
    return true;
  }
  const msg = error.message.toLowerCase();
  return (
    msg.includes("could not serialize access") ||
    msg.includes("write conflict") ||
    msg.includes("deadlock")
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Mandatory providers always receive the lead first; fair pool fills remaining
 * slots via persisted round-robin (no randomness).
 */
export const SERVICE_ALLOCATION_CONFIG: Record<
  string,
  { mandatory: readonly string[]; pool: readonly string[] }
> = {
  "Service 1": {
    mandatory: ["Provider 1"],
    pool: ["Provider 2", "Provider 3", "Provider 4"],
  },
  "Service 2": {
    mandatory: ["Provider 5"],
    pool: ["Provider 6", "Provider 7", "Provider 8"],
  },
  "Service 3": {
    mandatory: ["Provider 1", "Provider 4"],
    pool: [
      "Provider 2",
      "Provider 3",
      "Provider 5",
      "Provider 6",
      "Provider 7",
      "Provider 8",
    ],
  },
};

// ---------------------------------------------------------------------------
// Types & errors
// ---------------------------------------------------------------------------

export class AllocationError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number = 422,
  ) {
    super(message);
    this.name = "AllocationError";
  }
}

export interface CreateLeadInput {
  customerName: string;
  phone: string;
  city: string;
  description: string;
  serviceId: string;
}

export interface LeadWithAssignments {
  id: string;
  customerName: string;
  phone: string;
  city: string;
  description: string;
  serviceId: string;
  createdAt: Date;
  assignments: {
    id: string;
    providerId: string;
    providerName: string;
    assignedAt: Date;
  }[];
}

export interface ProviderSnapshot {
  id: string;
  name: string;
  remainingQuota: number;
}

interface ServiceAllocationPlan {
  serviceId: string;
  serviceName: string;
  mandatoryIds: string[];
  poolIds: string[];
  poolIndexByProviderId: Map<string, number>;
  providersById: Map<string, ProviderSnapshot>;
}

type TransactionClient = Prisma.TransactionClient;

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Creates a lead and assigns exactly three providers inside one transaction.
 * Duplicate (phone, service) is rejected by the database unique constraint.
 */
export async function createAndDistributeLead(
  input: CreateLeadInput,
): Promise<LeadWithAssignments> {
  const normalizedInput: CreateLeadInput = {
    ...input,
    phone: normalizePhone(input.phone),
  };

  const service = await prisma.service.findUnique({
    where: { id: normalizedInput.serviceId },
  });

  if (!service) {
    throw new AllocationError("Service not found", 404);
  }

  let lastError: unknown;

  for (let attempt = 0; attempt < SERIALIZATION_MAX_RETRIES; attempt++) {
    try {
      const lead = await prisma.$transaction(async (tx) => {
        const created = await tx.lead.create({ data: normalizedInput });

        await distributeLeadToProviders(
          tx,
          created.id,
          service.id,
          service.name,
        );

        return loadLeadWithAssignments(tx, created.id);
      }, TRANSACTION_OPTIONS);

      broadcastDashboard({
        type: "lead_assigned",
        payload: { leadId: lead.id, serviceId: lead.serviceId },
      });
      broadcastDashboard({ type: "quota_updated" });

      return lead;
    } catch (error) {
      lastError = error;
      if (
        isSerializationFailure(error) &&
        attempt < SERIALIZATION_MAX_RETRIES - 1
      ) {
        await sleep(SERIALIZATION_BASE_DELAY_MS * (attempt + 1));
        continue;
      }
      throw mapPrismaErrorToAllocationError(error);
    }
  }

  throw mapPrismaErrorToAllocationError(lastError);
}

export async function getDashboardSnapshot() {
  const [providers, assignments, leads] = await Promise.all([
    prisma.provider.findMany({
      orderBy: { name: "asc" },
      include: { _count: { select: { assignments: true } } },
    }),
    prisma.leadAssignment.findMany({
      include: {
        lead: { include: { service: true } },
        provider: true,
      },
      orderBy: { assignedAt: "desc" },
      take: 100,
    }),
    prisma.lead.count(),
  ]);

  return {
    providers: providers.map((p) => ({
      id: p.id,
      name: p.name,
      monthlyQuota: p.monthlyQuota,
      remainingQuota: p.remainingQuota,
      totalAssigned: p._count.assignments,
    })),
    assignments: assignments.map((a) => ({
      id: a.id,
      leadId: a.leadId,
      customerName: a.lead.customerName,
      phone: a.lead.phone,
      city: a.lead.city,
      serviceName: a.lead.service.name,
      providerName: a.provider.name,
      assignedAt: a.assignedAt.toISOString(),
    })),
    totalLeads: leads,
  };
}

// ---------------------------------------------------------------------------
// Core distribution (transaction-scoped)
// ---------------------------------------------------------------------------

/**
 * Full assignment pipeline: lock rows → mandatory → fair round-robin → persist.
 */
async function distributeLeadToProviders(
  tx: TransactionClient,
  leadId: string,
  serviceId: string,
  serviceName: string,
): Promise<string[]> {
  const plan = await buildAllocationPlan(tx, serviceId, serviceName);
  const assignedIds = new Set<string>();

  const mandatoryIds = assignMandatoryProviders(plan, assignedIds);
  const fairSlotsNeeded = TOTAL_ASSIGNMENTS_PER_LEAD - mandatoryIds.length;

  const fairIds =
    fairSlotsNeeded > 0
      ? await assignFairRoundRobinProviders(
          tx,
          plan,
          serviceId,
          assignedIds,
          fairSlotsNeeded,
        )
      : [];

  const allProviderIds = [...mandatoryIds, ...fairIds];

  if (allProviderIds.length !== TOTAL_ASSIGNMENTS_PER_LEAD) {
    throw new AllocationError(
      `Expected ${TOTAL_ASSIGNMENTS_PER_LEAD} providers, resolved ${allProviderIds.length}`,
      500,
    );
  }

  await persistAssignments(tx, leadId, allProviderIds, plan.providersById);

  return allProviderIds;
}

// ---------------------------------------------------------------------------
// Mandatory assignment
// ---------------------------------------------------------------------------

/**
 * Assigns all mandatory providers for the service. Fails if any mandatory
 * provider lacks quota or appears twice in the result set.
 */
function assignMandatoryProviders(
  plan: ServiceAllocationPlan,
  assignedIds: Set<string>,
): string[] {
  const result: string[] = [];

  for (const providerId of plan.mandatoryIds) {
    if (assignedIds.has(providerId)) {
      continue;
    }

    const provider = plan.providersById.get(providerId);
    if (!provider) {
      throw new AllocationError(
        `Mandatory provider missing from plan: ${providerId}`,
        500,
      );
    }

    if (provider.remainingQuota <= 0) {
      throw new AllocationError(
        `Mandatory provider "${provider.name}" has no remaining quota`,
        422,
      );
    }

    assignedIds.add(providerId);
    result.push(providerId);
  }

  return result;
}

// ---------------------------------------------------------------------------
// Fair round-robin
// ---------------------------------------------------------------------------

/**
 * Picks providers from the fair pool using a circular cursor stored in
 * `allocation_states`. Skips exhausted providers and those already assigned.
 */
async function assignFairRoundRobinProviders(
  tx: TransactionClient,
  plan: ServiceAllocationPlan,
  serviceId: string,
  assignedIds: Set<string>,
  slotsNeeded: number,
): Promise<string[]> {
  const state = await lockAllocationStateRow(tx, serviceId);

  const { picked, newLastIndex } = pickProvidersRoundRobin(
    plan.poolIds,
    plan.poolIndexByProviderId,
    plan.providersById,
    assignedIds,
    state.lastAssignedProviderIndex,
    slotsNeeded,
  );

  if (picked.length < slotsNeeded) {
    throw new AllocationError(
      `Not enough providers with quota for fair allocation (need ${slotsNeeded}, got ${picked.length})`,
      422,
    );
  }

  await tx.allocationState.update({
    where: { id: state.id },
    data: { lastAssignedProviderIndex: newLastIndex },
  });

  return picked;
}

/**
 * Deterministic fair pool rotation (no randomness).
 *
 * - **Multiple fair slots** (e.g. Service 1 & 2): sliding window — the next lead's
 *   first fair pick overlaps the previous lead's last fair pick (same pool index).
 * - **Single fair slot** (Service 3): classic rotation — next lead starts at the
 *   pool index after the previous lead's fair pick.
 *
 * Persisted `lastAssignedProviderIndex` is always the pool index of the **last**
 * fair pick committed for that service.
 */
export function pickProvidersRoundRobin(
  poolProviderIds: readonly string[],
  poolIndexByProviderId: Map<string, number>,
  providersById: Map<string, ProviderSnapshot>,
  assignedIds: Set<string>,
  lastIndex: number,
  slotsNeeded: number,
): { picked: string[]; newLastIndex: number } {
  const poolSize = poolProviderIds.length;
  if (poolSize === 0 || slotsNeeded === 0) {
    return { picked: [], newLastIndex: lastIndex };
  }

  const picked: string[] = [];
  /** First candidate index in `poolProviderIds` for this lead's fair picks. */
  let idx: number;
  if (lastIndex < 0) {
    idx = 0;
  } else if (slotsNeeded === 1) {
    idx = (lastIndex + 1) % poolSize;
  } else {
    idx = lastIndex % poolSize;
  }

  let lastSuccessfulPoolIndex = lastIndex;
  let attempts = 0;
  const maxAttempts = poolSize * (slotsNeeded + 2) + poolSize;

  while (picked.length < slotsNeeded && attempts < maxAttempts) {
    attempts += 1;
    const providerId = poolProviderIds[idx];
    const provider = providersById.get(providerId);

    if (provider && !assignedIds.has(providerId) && provider.remainingQuota > 0) {
      picked.push(providerId);
      assignedIds.add(providerId);
      poolIndexByProviderId.set(providerId, idx);
      lastSuccessfulPoolIndex = idx;
    }

    idx = (idx + 1) % poolSize;
  }

  const newLastIndex =
    picked.length > 0 ? lastSuccessfulPoolIndex : lastIndex;

  return { picked, newLastIndex };
}

// ---------------------------------------------------------------------------
// Persistence: assignments + atomic quota decrement
// ---------------------------------------------------------------------------

async function persistAssignments(
  tx: TransactionClient,
  leadId: string,
  providerIds: string[],
  providersById: Map<string, ProviderSnapshot>,
): Promise<void> {
  const assignedAt = new Date();

  for (const providerId of providerIds) {
    const provider = providersById.get(providerId);
    if (!provider) {
      throw new AllocationError(`Provider ${providerId} not found`, 500);
    }

    // DB unique (lead_id, provider_id) prevents duplicate assignment per lead.
    await tx.leadAssignment.create({
      data: { leadId, providerId, assignedAt },
    });

    // Atomic decrement: only succeeds if quota remains (concurrency-safe).
    const decremented = await tx.provider.updateMany({
      where: { id: providerId, remainingQuota: { gt: 0 } },
      data: { remainingQuota: { decrement: 1 } },
    });

    if (decremented.count !== 1) {
      throw new AllocationError(
        `Quota exhausted for provider "${provider.name}" during commit`,
        422,
      );
    }

    provider.remainingQuota -= 1;
  }
}

// ---------------------------------------------------------------------------
// Plan building & row locking (concurrency)
// ---------------------------------------------------------------------------

async function buildAllocationPlan(
  tx: TransactionClient,
  serviceId: string,
  serviceName: string,
): Promise<ServiceAllocationPlan> {
  const config = resolveServiceConfig(serviceName);
  const allNames = [...new Set([...config.mandatory, ...config.pool])];

  const providers = await tx.provider.findMany({
    where: { name: { in: [...allNames] } },
  });

  const providersByName = new Map(providers.map((p) => [p.name, p]));
  const providersById = new Map<string, ProviderSnapshot>();

  for (const name of allNames) {
    const provider = providersByName.get(name);
    if (!provider) {
      throw new AllocationError(`Provider not found in database: ${name}`, 500);
    }
    providersById.set(provider.id, {
      id: provider.id,
      name: provider.name,
      remainingQuota: provider.remainingQuota,
    });
  }

  const mandatoryIds = config.mandatory.map((n) => providersByName.get(n)!.id);
  const poolIds = config.pool.map((n) => providersByName.get(n)!.id);
  const poolIndexByProviderId = new Map(
    poolIds.map((id, index) => [id, index]),
  );

  const candidateIds = [...new Set([...mandatoryIds, ...poolIds])];

  // Lock in stable order to reduce deadlock risk under concurrent load.
  await lockProviderRows(tx, candidateIds);

  const locked = await tx.provider.findMany({
    where: { id: { in: candidateIds } },
  });

  for (const p of locked) {
    providersById.set(p.id, {
      id: p.id,
      name: p.name,
      remainingQuota: p.remainingQuota,
    });
  }

  return {
    serviceId,
    serviceName,
    mandatoryIds,
    poolIds,
    poolIndexByProviderId,
    providersById,
  };
}

/** `SELECT … FOR UPDATE` on providers in deterministic id order. */
async function lockProviderRows(
  tx: TransactionClient,
  providerIds: string[],
): Promise<void> {
  if (providerIds.length === 0) return;

  const sortedIds = [...providerIds].sort();

  await tx.$queryRaw`
    SELECT id FROM providers
    WHERE id IN (${Prisma.join(sortedIds)})
    ORDER BY id
    FOR UPDATE
  `;
}

/**
 * Locks the allocation cursor row, creating it if missing (safe under concurrency
 * via upsert + re-lock).
 */
async function lockAllocationStateRow(
  tx: TransactionClient,
  serviceId: string,
): Promise<{ id: string; lastAssignedProviderIndex: number }> {
  await tx.allocationState.upsert({
    where: { serviceId },
    create: { serviceId, lastAssignedProviderIndex: -1 },
    update: {},
  });

  const rows = await tx.$queryRaw<
    { id: string; lastAssignedProviderIndex: number }[]
  >`
    SELECT id, last_assigned_provider_index AS "lastAssignedProviderIndex"
    FROM allocation_states
    WHERE service_id = ${serviceId}
    FOR UPDATE
  `;

  if (rows.length === 0) {
    throw new AllocationError(
      "Allocation state missing after upsert",
      500,
    );
  }

  return rows[0];
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function resolveServiceConfig(serviceName: string) {
  const config = SERVICE_ALLOCATION_CONFIG[serviceName];
  if (!config) {
    throw new AllocationError(`Unknown service: ${serviceName}`, 400);
  }
  return config;
}

function normalizePhone(phone: string): string {
  return phone.trim().replace(/\s+/g, "");
}

async function loadLeadWithAssignments(
  tx: TransactionClient,
  leadId: string,
): Promise<LeadWithAssignments> {
  const result = await tx.lead.findUniqueOrThrow({
    where: { id: leadId },
    include: {
      assignments: {
        include: { provider: true },
        orderBy: { assignedAt: "asc" },
      },
    },
  });

  return {
    id: result.id,
    customerName: result.customerName,
    phone: result.phone,
    city: result.city,
    description: result.description,
    serviceId: result.serviceId,
    createdAt: result.createdAt,
    assignments: result.assignments.map((a) => ({
      id: a.id,
      providerId: a.providerId,
      providerName: a.provider.name,
      assignedAt: a.assignedAt,
    })),
  };
}

function mapPrismaErrorToAllocationError(error: unknown): AllocationError | unknown {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) {
    return error;
  }

  if (error.code === "P2002") {
    const msg = error.message.toLowerCase();

    /** Prisma often embeds DB fields in the message; `meta.target` may be a constraint name only. */
    if (msg.includes("lead_id") && msg.includes("provider_id")) {
      return new AllocationError(
        "This provider is already assigned to the lead",
        409,
      );
    }
    if (
      (msg.includes("phone") && msg.includes("service_id")) ||
      (msg.includes("`phone`") && msg.includes("`service_id`"))
    ) {
      return new AllocationError(
        "A lead with this phone already exists for the selected service",
        409,
      );
    }

    const target = normalizeUniqueTarget(error.meta?.target);

    const hasPhone = target.some((t) => t === "phone" || t.endsWith("_phone"));
    const hasService = target.some(
      (t) => t === "service_id" || t === "serviceid" || t.includes("service"),
    );
    if (hasPhone && hasService) {
      return new AllocationError(
        "A lead with this phone already exists for the selected service",
        409,
      );
    }

    const hasLead = target.some((t) => t.includes("lead"));
    const hasProvider = target.some((t) => t.includes("provider"));
    if (hasLead && hasProvider) {
      return new AllocationError(
        "This provider is already assigned to the lead",
        409,
      );
    }
  }

  if (error.code === "P2034") {
    return new AllocationError(
      "Could not complete allocation due to concurrent load. Please try again.",
      503,
    );
  }

  return error;
}

function normalizeUniqueTarget(target: unknown): string[] {
  if (Array.isArray(target)) {
    return target.map((f) => String(f).toLowerCase());
  }
  if (typeof target === "string") {
    return target
      .split(/[,_\s]+/)
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
  }
  return [];
}
