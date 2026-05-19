import { EventEmitter } from "events";
import type { DashboardSnapshot } from "@/types/dashboard";
import type { SseMessage, SseMessageType } from "@/types/sse";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type DashboardEventType = Extract<
  SseMessageType,
  "lead_assigned" | "quota_updated" | "quota_reset" | "ping"
>;

export interface DashboardEvent {
  type: DashboardEventType;
  payload?: unknown;
  at: string;
}

export interface SseOutboundMessage extends SseMessage {
  id?: string;
}

// ---------------------------------------------------------------------------
// In-process pub/sub (ephemeral; allocation state remains in PostgreSQL).
// Multi-instance / serverless: connect this bus to Redis (or similar) so every
// node receives `broadcastDashboard` — not implemented in this repo.
// ---------------------------------------------------------------------------

const CHANNEL = "dashboard";

const globalForRealtime = globalThis as unknown as {
  dashboardEmitter: EventEmitter | undefined;
  sseEventCounter: number;
};

function getEmitter(): EventEmitter {
  if (!globalForRealtime.dashboardEmitter) {
    globalForRealtime.dashboardEmitter = new EventEmitter();
    globalForRealtime.dashboardEmitter.setMaxListeners(500);
    globalForRealtime.sseEventCounter = 0;
  }
  return globalForRealtime.dashboardEmitter;
}

function nextEventId(): string {
  globalForRealtime.sseEventCounter =
    (globalForRealtime.sseEventCounter ?? 0) + 1;
  return String(globalForRealtime.sseEventCounter);
}

/** Notify all open SSE connections that dashboard data may have changed. */
export function broadcastDashboard(event: Omit<DashboardEvent, "at">): void {
  const message: DashboardEvent = {
    ...event,
    at: new Date().toISOString(),
  };
  getEmitter().emit(CHANNEL, message);
}

export function subscribeDashboard(
  listener: (event: DashboardEvent) => void,
): () => void {
  const emitter = getEmitter();
  emitter.on(CHANNEL, listener);
  return () => emitter.off(CHANNEL, listener);
}

// ---------------------------------------------------------------------------
// SSE stream encoding (App Router route uses this)
// ---------------------------------------------------------------------------

const HEARTBEAT_MS = 25_000;
const RETRY_MS = 3_000;

export function formatSseChunk(message: SseOutboundMessage): string {
  const lines: string[] = [];

  if (message.id) {
    lines.push(`id: ${message.id}`);
  }

  lines.push(`event: ${message.type}`);
  lines.push(`data: ${JSON.stringify(message)}`);
  lines.push("", "");

  return lines.join("\n");
}

export interface DashboardSseStreamOptions {
  signal: AbortSignal;
  fetchSnapshot: () => Promise<DashboardSnapshot>;
}

/**
 * Builds a ReadableStream for `GET /api/events` with initial snapshot,
 * heartbeat, and live updates when allocation/webhook code broadcasts.
 */
export function createDashboardSseStream(
  options: DashboardSseStreamOptions,
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  let closed = false;
  let unsubscribe: (() => void) | undefined;
  let heartbeat: ReturnType<typeof setInterval> | undefined;
  let refreshTimer: ReturnType<typeof setTimeout> | undefined;

  const enqueue = (
    controller: ReadableStreamDefaultController<Uint8Array>,
    message: SseOutboundMessage,
  ) => {
    if (closed) return;
    try {
      controller.enqueue(encoder.encode(formatSseChunk(message)));
    } catch {
      closed = true;
    }
  };

  const pushSnapshot = async (
    controller: ReadableStreamDefaultController<Uint8Array>,
    type: SseMessageType,
    at?: string,
  ) => {
    try {
      const snapshot = await options.fetchSnapshot();
      enqueue(controller, {
        id: nextEventId(),
        type,
        payload: snapshot,
        at: at ?? new Date().toISOString(),
      });
    } catch (error) {
      console.error("SSE snapshot refresh failed", error);
      enqueue(controller, {
        id: nextEventId(),
        type: "error",
        payload: { message: "Failed to load dashboard snapshot" },
        at: new Date().toISOString(),
      });
    }
  };

  /** Coalesce rapid broadcasts into one DB read. */
  const scheduleSnapshotRefresh = (
    controller: ReadableStreamDefaultController<Uint8Array>,
    type: SseMessageType,
    at?: string,
  ) => {
    if (refreshTimer) clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => {
      void pushSnapshot(controller, type, at);
    }, 50);
  };

  const cleanup = (controller: ReadableStreamDefaultController<Uint8Array>) => {
    if (closed) return;
    closed = true;
    if (heartbeat) clearInterval(heartbeat);
    if (refreshTimer) clearTimeout(refreshTimer);
    unsubscribe?.();
    try {
      controller.close();
    } catch {
      /* already closed */
    }
  };

  return new ReadableStream({
    start(controller) {
      enqueue(controller, {
        id: nextEventId(),
        type: "ping",
        at: new Date().toISOString(),
      });

      void pushSnapshot(controller, "snapshot");

      unsubscribe = subscribeDashboard((event) => {
        if (event.type === "ping") {
          enqueue(controller, {
            id: nextEventId(),
            type: "ping",
            at: event.at,
          });
          return;
        }

        scheduleSnapshotRefresh(controller, event.type, event.at);
      });

      heartbeat = setInterval(() => {
        enqueue(controller, {
          id: nextEventId(),
          type: "ping",
          at: new Date().toISOString(),
        });
      }, HEARTBEAT_MS);

      options.signal.addEventListener("abort", () => cleanup(controller));
    },
    cancel() {
      closed = true;
      if (heartbeat) clearInterval(heartbeat);
      if (refreshTimer) clearTimeout(refreshTimer);
      unsubscribe?.();
    },
  });
}

export function sseResponseHeaders(): HeadersInit {
  return {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  };
}

export function sseRetryComment(): string {
  return `retry: ${RETRY_MS}\n\n`;
}
