"use client";

import { useEffect, useRef, useState } from "react";
import type { DashboardSnapshot } from "@/types/dashboard";
import type { SseMessage } from "@/types/sse";

export type ActivityLevel = "info" | "success" | "warn" | "system";

export interface ActivityEntry {
  id: string;
  at: string;
  level: ActivityLevel;
  tag: string;
  message: string;
}

const MAX_ENTRIES = 80;

function entry(
  level: ActivityLevel,
  tag: string,
  message: string,
  at: string,
): ActivityEntry {
  return {
    id: `${at}-${Math.random().toString(36).slice(2, 9)}`,
    at,
    level,
    tag,
    message,
  };
}

/** Builds customer-facing activity log from live updates (UI only). */
export function useActivityFeed(
  data: DashboardSnapshot | null,
  lastEventType: SseMessage["type"] | null,
  lastEventAt: string | null,
  connectionStatus: string,
) {
  const [feed, setFeed] = useState<ActivityEntry[]>([]);
  const prevRef = useRef<DashboardSnapshot | null>(null);
  const initRef = useRef(false);

  useEffect(() => {
    if (connectionStatus === "live" && !initRef.current) {
      initRef.current = true;
      setFeed((f) =>
        [
          entry(
            "system",
            "Connected",
            "Live dashboard updates are active",
            new Date().toISOString(),
          ),
          ...f,
        ].slice(0, MAX_ENTRIES),
      );
    }
  }, [connectionStatus]);

  useEffect(() => {
    if (!data || !lastEventAt) return;

    const prev = prevRef.current;
    const at = lastEventAt;
    const additions: ActivityEntry[] = [];

    if (!prev) {
      additions.push(
        entry(
          "system",
          "Workspace",
          `Loaded ${data.providers.length} providers and ${data.totalLeads} leads`,
          at,
        ),
      );
    } else {
      if (data.totalLeads > prev.totalLeads) {
        const delta = data.totalLeads - prev.totalLeads;
        additions.push(
          entry(
            "success",
            "New lead",
            `${delta} new request${delta > 1 ? "s" : ""} received and routed to providers`,
            at,
          ),
        );
      }

      const prevRem = prev.providers.reduce((s, p) => s + p.remainingQuota, 0);
      const nextRem = data.providers.reduce((s, p) => s + p.remainingQuota, 0);

      if (nextRem > prevRem && lastEventType === "quota_reset") {
        additions.push(
          entry(
            "warn",
            "Quotas",
            "Monthly provider quotas were restored",
            at,
          ),
        );
      } else if (nextRem !== prevRem && lastEventType === "quota_updated") {
        additions.push(
          entry(
            "info",
            "Quotas",
            `Provider capacity updated (${prevRem} → ${nextRem} slots remaining)`,
            at,
          ),
        );
      }

      for (const p of data.providers) {
        const old = prev.providers.find((x) => x.id === p.id);
        if (old && old.remainingQuota > 0 && p.remainingQuota <= 0) {
          additions.push(
            entry(
              "warn",
              "Capacity",
              `${p.name} reached their monthly limit`,
              at,
            ),
          );
        }
      }

      if (lastEventType === "lead_assigned" && additions.length === 0) {
        const latest = data.assignments[0];
        if (latest) {
          additions.push(
            entry(
              "success",
              "Assignment",
              `${latest.customerName} was assigned to ${latest.providerName} (${latest.serviceName})`,
              at,
            ),
          );
        }
      }
    }

    if (additions.length > 0) {
      setFeed((f) => [...additions, ...f].slice(0, MAX_ENTRIES));
    }

    prevRef.current = data;
  }, [data, lastEventType, lastEventAt]);

  const pushManual = (level: ActivityLevel, tag: string, message: string) => {
    setFeed((f) =>
      [entry(level, tag, message, new Date().toISOString()), ...f].slice(
        0,
        MAX_ENTRIES,
      ),
    );
  };

  return { feed, pushManual };
}
