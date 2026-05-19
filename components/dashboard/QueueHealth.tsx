import type { ReactNode } from "react";
import type { ServicePoolHealth } from "@/lib/dashboard-view";
import { Badge } from "@/components/ui/Badge";
import { sectionLabel } from "@/lib/ui";

export function QueueHealth({ pools }: { pools: ServicePoolHealth[] }) {
  return (
    <div className="divide-y divide-zinc-800/60">
      {pools.map((pool) => (
        <QueueHealthItem key={pool.serviceName} pool={pool} />
      ))}
    </div>
  );
}

function QueueHealthItem({ pool }: { pool: ServicePoolHealth }) {
  return (
    <div className="px-6 py-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-semibold text-white">{pool.serviceName}</h3>
        <Badge variant="indigo">{pool.poolUsagePct}% capacity used</Badge>
      </div>
      <p className="mt-1 text-sm text-zinc-500">
        {pool.activeInPool} of {pool.pool.length} rotating providers available
      </p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <QueueHealthBlock label="Priority partners">
          <p className="mt-1 text-sm text-zinc-300">
            {pool.mandatory.join(", ")}
          </p>
        </QueueHealthBlock>
        <QueueHealthBlock label="Next available">
          <p className="mt-1 text-sm font-medium text-emerald-400/90">
            {pool.nextEligible ?? "None available"}
          </p>
        </QueueHealthBlock>
      </div>
      {pool.exhaustedInPool.length > 0 && (
        <p className="mt-3 text-xs text-red-400/80">
          At capacity: {pool.exhaustedInPool.join(", ")}
        </p>
      )}
    </div>
  );
}

function QueueHealthBlock({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-zinc-800/50 bg-[#0b1020]/40 px-4 py-3">
      <p className={sectionLabel}>{label}</p>
      {children}
    </div>
  );
}
