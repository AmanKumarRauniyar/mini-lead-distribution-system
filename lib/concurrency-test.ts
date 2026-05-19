import { prisma } from "@/lib/db";
import {
  AllocationError,
  createAndDistributeLead,
  TOTAL_ASSIGNMENTS_PER_LEAD,
} from "@/lib/allocation";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ConcurrentLeadStressOptions {
  /** Number of parallel lead creations (default: 10). */
  count?: number;
  /** Target service id; if omitted, uses first service from DB. */
  serviceId?: string;
  /**
   * `direct` — parallel calls to allocation layer (harshest DB test).
   * `http` — parallel POST /api/leads (full stack).
   */
  mode?: "direct" | "http";
  /** Required when mode is `http` (e.g. http://localhost:3000). */
  baseUrl?: string;
}

export interface ConcurrentLeadStressResult {
  mode: "direct" | "http";
  requested: number;
  succeeded: number;
  failed: number;
  durationMs: number;
  serviceId: string;
  serviceName: string;
  /** Rows inserted into `lead_assignments` during this run (from DB count delta). */
  assignmentsCreated: number;
  expectedAssignmentRows: number;
  quota: {
    before: ProviderQuotaRow[];
    after: ProviderQuotaRow[];
    totalRemainingBefore: number;
    totalRemainingAfter: number;
    totalDecremented: number;
    expectedDecrement: number;
    consistent: boolean;
  };
  failures: StressFailure[];
  providerAssignmentDelta: Record<string, number>;
}

export interface ProviderQuotaRow {
  id: string;
  name: string;
  remainingQuota: number;
  monthlyQuota: number;
}

interface StressFailure {
  index: number;
  statusCode?: number;
  message: string;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Fires N concurrent lead creations and validates quota / assignment consistency.
 */
export async function runConcurrentLeadStressTest(
  options: ConcurrentLeadStressOptions = {},
): Promise<ConcurrentLeadStressResult> {
  const count = options.count ?? 10;
  const mode = options.mode ?? "direct";

  if (count < 1 || count > 50) {
    throw new Error("count must be between 1 and 50");
  }

  if (mode === "http" && !options.baseUrl) {
    throw new Error("baseUrl is required when mode is http");
  }

  const service = await resolveService(options.serviceId);
  const runId = Date.now();
  const quotaBefore = await loadProviderQuotas();
  const assignmentCountBefore = await prisma.leadAssignment.count();

  const started = performance.now();

  const outcomes =
    mode === "direct"
      ? await runDirectConcurrent(count, service.id, runId)
      : await runHttpConcurrent(count, service.id, runId, options.baseUrl!);

  const durationMs = Math.round(performance.now() - started);
  const quotaAfter = await loadProviderQuotas();
  const assignmentCountAfter = await prisma.leadAssignment.count();
  const assignmentsCreated = assignmentCountAfter - assignmentCountBefore;

  const succeeded = outcomes.filter((o) => o.ok).length;
  const failed = count - succeeded;
  const failures: StressFailure[] = outcomes
    .filter((o) => !o.ok)
    .map((o) => ({
      index: o.index,
      statusCode: o.statusCode,
      message: o.message,
    }));

  const totalRemainingBefore = sumRemaining(quotaBefore);
  const totalRemainingAfter = sumRemaining(quotaAfter);
  const totalDecremented = totalRemainingBefore - totalRemainingAfter;
  const expectedDecrement = succeeded * TOTAL_ASSIGNMENTS_PER_LEAD;

  const providerAssignmentDelta = computeAssignmentDelta(
    quotaBefore,
    quotaAfter,
  );

  return {
    mode,
    requested: count,
    succeeded,
    failed,
    durationMs,
    serviceId: service.id,
    serviceName: service.name,
    assignmentsCreated,
    expectedAssignmentRows: succeeded * TOTAL_ASSIGNMENTS_PER_LEAD,
    quota: {
      before: quotaBefore,
      after: quotaAfter,
      totalRemainingBefore,
      totalRemainingAfter,
      totalDecremented,
      expectedDecrement,
      consistent: totalDecremented === expectedDecrement,
    },
    failures,
    providerAssignmentDelta,
  };
}

// ---------------------------------------------------------------------------
// Execution modes
// ---------------------------------------------------------------------------

interface Outcome {
  index: number;
  ok: boolean;
  statusCode?: number;
  message: string;
}

async function runDirectConcurrent(
  count: number,
  serviceId: string,
  runId: number,
): Promise<Outcome[]> {
  return Promise.all(
    Array.from({ length: count }, (_, index) =>
      createLeadAttempt(index, serviceId, runId),
    ),
  );
}

async function createLeadAttempt(
  index: number,
  serviceId: string,
  runId: number,
): Promise<Outcome> {
  try {
    await createAndDistributeLead({
      customerName: `Stress User ${index + 1}`,
      phone: `+1999${runId}${String(index).padStart(2, "0")}`,
      city: "Stress City",
      description: `Concurrent stress lead #${index + 1} (run ${runId})`,
      serviceId,
    });

    return { index, ok: true, message: "created" };
  } catch (error) {
    if (error instanceof AllocationError) {
      return {
        index,
        ok: false,
        statusCode: error.statusCode,
        message: error.message,
      };
    }

    return {
      index,
      ok: false,
      message: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

async function runHttpConcurrent(
  count: number,
  serviceId: string,
  runId: number,
  baseUrl: string,
): Promise<Outcome[]> {
  const url = `${baseUrl.replace(/\/$/, "")}/api/leads`;

  return Promise.all(
    Array.from({ length: count }, async (_, index) => {
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            customerName: `Stress User ${index + 1}`,
            phone: `+1888${runId}${String(index).padStart(2, "0")}`,
            city: "Stress City",
            description: `HTTP stress lead #${index + 1} (run ${runId})`,
            serviceId,
          }),
        });

        const body = (await res.json()) as { error?: string };

        if (!res.ok) {
          return {
            index,
            ok: false,
            statusCode: res.status,
            message: body.error ?? res.statusText,
          };
        }

        return { index, ok: true, message: "created" };
      } catch (error) {
        return {
          index,
          ok: false,
          message: error instanceof Error ? error.message : "Network error",
        };
      }
    }),
  );
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function resolveService(serviceId?: string) {
  if (serviceId) {
    const service = await prisma.service.findUnique({ where: { id: serviceId } });
    if (!service) {
      throw new Error(`Service not found: ${serviceId}`);
    }
    return service;
  }

  const service = await prisma.service.findFirst({ orderBy: { name: "asc" } });
  if (!service) {
    throw new Error("No services in database — run seed first");
  }
  return service;
}

async function loadProviderQuotas(): Promise<ProviderQuotaRow[]> {
  const rows = await prisma.provider.findMany({
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      remainingQuota: true,
      monthlyQuota: true,
    },
  });
  return rows;
}

function sumRemaining(rows: ProviderQuotaRow[]): number {
  return rows.reduce((sum, p) => sum + p.remainingQuota, 0);
}

function computeAssignmentDelta(
  before: ProviderQuotaRow[],
  after: ProviderQuotaRow[],
): Record<string, number> {
  const delta: Record<string, number> = {};
  for (const prev of before) {
    const next = after.find((p) => p.id === prev.id);
    if (next) {
      const change = prev.remainingQuota - next.remainingQuota;
      if (change !== 0) {
        delta[prev.name] = change;
      }
    }
  }
  return delta;
}
