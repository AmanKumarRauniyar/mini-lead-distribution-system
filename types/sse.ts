import type { DashboardSnapshot } from "@/types/dashboard";

/** Server → client SSE payload shapes. */
export type SseMessageType =
  | "snapshot"
  | "lead_assigned"
  | "quota_updated"
  | "quota_reset"
  | "ping"
  | "error";

export interface SseMessage {
  type: SseMessageType;
  payload?: DashboardSnapshot | { message: string };
  at?: string;
}

export function isDashboardSnapshotPayload(
  payload: SseMessage["payload"],
): payload is DashboardSnapshot {
  return (
    payload !== undefined &&
    typeof payload === "object" &&
    payload !== null &&
    "providers" in payload &&
    "assignments" in payload
  );
}
