"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { DashboardSnapshot } from "@/types/dashboard";
import { isDashboardSnapshotPayload, type SseMessage } from "@/types/sse";

export type SseConnectionStatus = "connecting" | "live" | "reconnecting" | "error";

export interface UseDashboardSSEOptions {
  /** SSE endpoint (default: /api/events). */
  url?: string;
  enabled?: boolean;
}

export interface UseDashboardSSEResult {
  data: DashboardSnapshot | null;
  status: SseConnectionStatus;
  error: string | null;
  lastEventAt: string | null;
  /** Last non-ping SSE message type (for ops activity feed). */
  lastEventType: SseMessage["type"] | null;
  reconnect: () => void;
}

/**
 * Subscribes to dashboard SSE and keeps snapshot state in sync.
 */
export function useDashboardSSE(
  options: UseDashboardSSEOptions = {},
): UseDashboardSSEResult {
  const { url = "/api/events", enabled = true } = options;

  const [data, setData] = useState<DashboardSnapshot | null>(null);
  const [status, setStatus] = useState<SseConnectionStatus>("connecting");
  const [error, setError] = useState<string | null>(null);
  const [lastEventAt, setLastEventAt] = useState<string | null>(null);
  const [lastEventType, setLastEventType] =
    useState<SseMessage["type"] | null>(null);
  const [connectKey, setConnectKey] = useState(0);

  const sourceRef = useRef<EventSource | null>(null);

  const applySnapshot = useCallback((snapshot: DashboardSnapshot) => {
    setData(snapshot);
    setError(null);
    setStatus("live");
  }, []);

  const reconnect = useCallback(() => {
    sourceRef.current?.close();
    setConnectKey((k) => k + 1);
    setStatus("connecting");
    setError(null);
  }, []);

  useEffect(() => {
    if (!enabled) return;

    const source = new EventSource(url);
    sourceRef.current = source;

    source.onopen = () => {
      setStatus("live");
      setError(null);
    };

    source.onerror = () => {
      setStatus((prev) => (prev === "live" ? "reconnecting" : "connecting"));
      setError("Connection lost — browser will retry automatically");
    };

    const handleMessage = (event: MessageEvent<string>) => {
      try {
        const msg = JSON.parse(event.data) as SseMessage;

        if (msg.at) {
          setLastEventAt(msg.at);
        }

        if (msg.type === "error") {
          const payload = msg.payload as { message?: string } | undefined;
          setError(payload?.message ?? "Stream error");
          setStatus("error");
          return;
        }

        if (msg.type === "ping") {
          return;
        }

        setLastEventType(msg.type);

        if (isDashboardSnapshotPayload(msg.payload)) {
          applySnapshot(msg.payload);
        }
      } catch {
        /* ignore malformed frames */
      }
    };

    source.onmessage = handleMessage;

    source.addEventListener("snapshot", handleMessage);
    source.addEventListener("lead_assigned", handleMessage);
    source.addEventListener("quota_updated", handleMessage);
    source.addEventListener("quota_reset", handleMessage);

    return () => {
      source.close();
      sourceRef.current = null;
    };
  }, [url, enabled, connectKey, applySnapshot]);

  return { data, status, error, lastEventAt, lastEventType, reconnect };
}
