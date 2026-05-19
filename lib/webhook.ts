/**
 * Webhook handlers — at-most-once side effects via WebhookEvent.event_key (UNIQUE).
 * Serializable tx + FOR UPDATE + insert-first claim; P2002 → alreadyProcessed.
 */
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { broadcastDashboard } from "@/lib/realtime";

const WEBHOOK_TRANSACTION = {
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

export class WebhookError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number = 400,
  ) {
    super(message);
    this.name = "WebhookError";
  }
}

export interface ResetQuotaResult {
  success: true;
  alreadyProcessed: boolean;
  providersReset: number;
  eventKey: string;
  processedAt: string | null;
}

/**
 * Idempotent quota reset webhook.
 *
 * Flow (single transaction):
 * 1. Try to record `eventKey` in WebhookEvent (unique constraint).
 * 2. If key already exists → success no-op (`alreadyProcessed: true`).
 * 3. If insert succeeds → reset all providers' `remainingQuota` once.
 *
 * Concurrent duplicate deliveries race on INSERT; only one wins, others get P2002.
 */
export async function resetQuotasIdempotent(
  eventKey: string,
): Promise<ResetQuotaResult> {
  const key = normalizeEventKey(eventKey);

  type Outcome = {
    alreadyProcessed: boolean;
    providersReset: number;
    processedAt: string | null;
  };

  let outcome: Outcome | undefined;
  let lastError: unknown;

  for (let attempt = 0; attempt < SERIALIZATION_MAX_RETRIES; attempt++) {
    try {
      outcome = await prisma.$transaction(async (tx) => {
        const claim = await claimWebhookEvent(tx, key);

        if (claim.alreadyProcessed) {
          return {
            alreadyProcessed: true,
            providersReset: 0,
            processedAt: claim.processedAt,
          };
        }

        /** Restore each provider to their own monthly cap (not a global constant). */
        const resetCount = await tx.$executeRaw`
          UPDATE providers SET remaining_quota = monthly_quota
        `;

        return {
          alreadyProcessed: false,
          providersReset: Number(resetCount),
          processedAt: claim.processedAt,
        };
      }, WEBHOOK_TRANSACTION);
      break;
    } catch (error) {
      lastError = error;
      if (
        isSerializationFailure(error) &&
        attempt < SERIALIZATION_MAX_RETRIES - 1
      ) {
        await sleep(SERIALIZATION_BASE_DELAY_MS * (attempt + 1));
        continue;
      }
      throw error;
    }
  }

  if (!outcome) {
    throw lastError instanceof Error ? lastError : new Error("Webhook failed");
  }

  if (!outcome.alreadyProcessed) {
    broadcastDashboard({ type: "quota_reset" });
    broadcastDashboard({ type: "quota_updated" });
  }

  return {
    success: true,
    eventKey: key,
    alreadyProcessed: outcome.alreadyProcessed,
    providersReset: outcome.providersReset,
    processedAt: outcome.processedAt,
  };
}

type TransactionClient = Prisma.TransactionClient;

interface ClaimResult {
  alreadyProcessed: boolean;
  processedAt: string | null;
}

/**
 * Claims an event key for processing. Insert-first pattern guarantees
 * at-most-once side effects when combined with the unique index on event_key.
 */
async function claimWebhookEvent(
  tx: TransactionClient,
  eventKey: string,
): Promise<ClaimResult> {
  const existing = await tx.$queryRaw<{ processed_at: Date }[]>`
    SELECT processed_at
    FROM webhook_events
    WHERE event_key = ${eventKey}
    FOR UPDATE
  `;

  if (existing.length > 0) {
    return {
      alreadyProcessed: true,
      processedAt: existing[0].processed_at.toISOString(),
    };
  }

  try {
    const created = await tx.webhookEvent.create({
      data: { eventKey },
    });

    return {
      alreadyProcessed: false,
      processedAt: created.processedAt.toISOString(),
    };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const row = await tx.webhookEvent.findUnique({
        where: { eventKey },
        select: { processedAt: true },
      });

      return {
        alreadyProcessed: true,
        processedAt: row?.processedAt.toISOString() ?? null,
      };
    }
    throw error;
  }
}

function normalizeEventKey(eventKey: string): string {
  const key = eventKey?.trim();
  if (!key) {
    throw new WebhookError("eventKey is required");
  }
  if (key.length > 255) {
    throw new WebhookError("eventKey must be at most 255 characters");
  }
  return key;
}

/** Returns whether an event key has already been processed (read-only). */
export async function isWebhookEventProcessed(
  eventKey: string,
): Promise<boolean> {
  const key = normalizeEventKey(eventKey);
  const row = await prisma.webhookEvent.findUnique({
    where: { eventKey: key },
    select: { id: true },
  });
  return row !== null;
}
