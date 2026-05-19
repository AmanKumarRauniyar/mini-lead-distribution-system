import type { EngineState } from "@/lib/dashboard-view";
import { formatTs } from "@/lib/dashboard-view";
import { Badge } from "@/components/ui/Badge";

const stateConfig: Record<
  EngineState,
  { label: string; variant: "emerald" | "blue" | "default" }
> = {
  idle: { label: "Ready", variant: "default" },
  running: { label: "Active", variant: "emerald" },
  processing: { label: "Routing", variant: "blue" },
};

export function EngineStatus({
  state,
  lastAllocationAt,
  totalLeads,
}: {
  state: EngineState;
  lastAllocationAt: string | null;
  totalLeads: number;
}) {
  const cfg = stateConfig[state];

  return (
    <div className="space-y-5 px-6 py-5">
      <EngineStatusHeader cfg={cfg} />
      <dl className="grid grid-cols-2 gap-4">
        <div className="rounded-2xl border border-zinc-800/50 bg-[#0b1020]/50 p-4">
          <dt className="text-xs font-medium uppercase tracking-wider text-zinc-500">
            Leads received
          </dt>
          <dd className="mt-1 text-2xl font-bold tabular-nums text-white">
            {totalLeads}
          </dd>
        </div>
        <EngineStatusLastAssignment at={lastAllocationAt} />
      </dl>
      {state === "idle" && (
        <p className="rounded-2xl border border-zinc-800/40 bg-zinc-900/30 px-4 py-3 text-sm text-zinc-500">
          No new requests right now. Submissions will appear here automatically.
        </p>
      )}
    </div>
  );
}

function EngineStatusHeader({
  cfg,
}: {
  cfg: { label: string; variant: "emerald" | "blue" | "default" };
}) {
  return (
    <div className="flex items-center gap-3">
      <Badge variant={cfg.variant}>{cfg.label}</Badge>
      <span className="text-sm text-zinc-500">Routing status</span>
    </div>
  );
}

function EngineStatusLastAssignment({ at }: { at: string | null }) {
  return (
    <div className="rounded-2xl border border-zinc-800/50 bg-[#0b1020]/50 p-4">
      <dt className="text-xs font-medium uppercase tracking-wider text-zinc-500">
        Last assignment
      </dt>
      <dd className="mt-1 text-sm text-zinc-400">{formatTs(at)}</dd>
    </div>
  );
}
