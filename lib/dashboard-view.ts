import { SERVICE_ALLOCATION_CONFIG } from "@/lib/allocation";
import type {
  DashboardAssignment,
  DashboardProvider,
  DashboardSnapshot,
} from "@/types/dashboard";

/** Presentation-only derivations from dashboard snapshot (no extra API calls). */

export type EngineState = "idle" | "running" | "processing";

export interface ProviderRow extends DashboardProvider {
  lastAssignedAt: string | null;
  state: "active" | "low" | "exhausted";
}

export interface ServicePoolHealth {
  serviceName: string;
  mandatory: string[];
  pool: string[];
  activeInPool: number;
  exhaustedInPool: string[];
  nextEligible: string | null;
  poolUsagePct: number;
}

export function deriveProviderRows(
  providers: DashboardProvider[],
  assignments: DashboardAssignment[],
): ProviderRow[] {
  const lastByProvider = new Map<string, string>();

  for (const a of assignments) {
    const prev = lastByProvider.get(a.providerName);
    if (!prev || new Date(a.assignedAt) > new Date(prev)) {
      lastByProvider.set(a.providerName, a.assignedAt);
    }
  }

  return providers.map((p) => {
    const pct =
      p.monthlyQuota > 0 ? (p.remainingQuota / p.monthlyQuota) * 100 : 0;
    let state: ProviderRow["state"] = "active";
    if (p.remainingQuota <= 0) state = "exhausted";
    else if (pct <= 30) state = "low";

    return {
      ...p,
      lastAssignedAt: lastByProvider.get(p.name) ?? null,
      state,
    };
  });
}

export function deriveServicePoolHealth(
  providers: DashboardProvider[],
): ServicePoolHealth[] {
  const byName = new Map(providers.map((p) => [p.name, p]));

  return Object.entries(SERVICE_ALLOCATION_CONFIG).map(
    ([serviceName, config]) => {
      const poolNames = [...config.pool];
      const exhaustedInPool = poolNames.filter(
        (n) => (byName.get(n)?.remainingQuota ?? 0) <= 0,
      );
      const activeInPool = poolNames.length - exhaustedInPool.length;
      const nextEligible =
        poolNames.find((n) => (byName.get(n)?.remainingQuota ?? 0) > 0) ??
        null;
      const totalCap = poolNames.reduce(
        (s, n) => s + (byName.get(n)?.monthlyQuota ?? 0),
        0,
      );
      const totalRem = poolNames.reduce(
        (s, n) => s + (byName.get(n)?.remainingQuota ?? 0),
        0,
      );
      const poolUsagePct =
        totalCap > 0 ? Math.round(((totalCap - totalRem) / totalCap) * 100) : 0;

      return {
        serviceName,
        mandatory: [...config.mandatory],
        pool: poolNames,
        activeInPool,
        exhaustedInPool,
        nextEligible,
        poolUsagePct,
      };
    },
  );
}

export function deriveEngineState(
  snapshot: DashboardSnapshot,
  sseLive: boolean,
  lastEventAt: string | null,
): EngineState {
  if (!sseLive) return snapshot.totalLeads > 0 ? "running" : "idle";
  if (snapshot.totalLeads === 0) return "idle";

  if (lastEventAt) {
    const ms = Date.now() - new Date(lastEventAt).getTime();
    if (ms < 8000) return "processing";
  }

  return "running";
}

export function formatTs(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

export function formatTsShort(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString("en-US", { hour12: false });
}
