"use client";

import { useEffect, useRef } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Radio,
  RefreshCw,
  Zap,
} from "lucide-react";
import type { ActivityEntry } from "@/hooks/useActivityFeed";
import { formatTsShort } from "@/lib/dashboard-view";
import { Badge } from "@/components/ui/Badge";

const levelConfig: Record<
  ActivityEntry["level"],
  { icon: typeof Zap; badge: "emerald" | "blue" | "amber" | "default" }
> = {
  success: { icon: CheckCircle2, badge: "emerald" },
  info: { icon: Activity, badge: "blue" },
  warn: { icon: AlertTriangle, badge: "amber" },
  system: { icon: Radio, badge: "default" },
};

export function ActivityFeed({ entries }: { entries: ActivityEntry[] }) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [entries.length]);

  if (entries.length === 0) {
    return (
      <div className="flex flex-col items-center px-6 py-12 text-center">
        <RefreshCw className="h-8 w-8 text-zinc-600" />
        <p className="mt-3 text-sm text-zinc-500">
          Activity from new requests, assignments, and quota changes will
          appear here.
        </p>
      </div>
    );
  }

  return (
    <div
      className="max-h-[480px] overflow-y-auto px-4 py-2"
      role="log"
      aria-live="polite"
    >
      <ul className="relative space-y-0">
        <li
          className="absolute bottom-2 left-[19px] top-2 w-px bg-gradient-to-b from-zinc-700 via-zinc-800 to-transparent"
          aria-hidden
        />
        {entries.map((e) => {
          const cfg = levelConfig[e.level];
          const Icon = cfg.icon;
          return (
            <li key={e.id} className="relative flex gap-4 py-3">
              <div className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-zinc-800/80 bg-zinc-900/80 shadow-sm">
                <Icon className="h-4 w-4 text-zinc-400" aria-hidden />
              </div>
              <div className="min-w-0 flex-1 pt-0.5">
                <ActivityFeedMeta tag={e.tag} at={e.at} badge={cfg.badge} />
                <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">
                  {e.message}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
      <div ref={bottomRef} />
    </div>
  );
}

function ActivityFeedMeta({
  tag,
  at,
  badge,
}: {
  tag: string;
  at: string;
  badge: "emerald" | "blue" | "amber" | "default";
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Badge variant={badge}>{tag}</Badge>
      <time className="text-xs text-zinc-600" dateTime={at}>
        {formatTsShort(at)}
      </time>
    </div>
  );
}
