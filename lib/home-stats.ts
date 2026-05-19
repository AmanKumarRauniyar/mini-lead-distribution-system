import type { DashboardSnapshot } from "@/types/dashboard";

/** Presentation-only aggregates for marketing / homepage surfaces. */
export function summarizeSnapshot(data: DashboardSnapshot) {
  const totalProviders = data.providers.length;
  const activeProviders = data.providers.filter((p) => p.remainingQuota > 0).length;
  const totalAssignments = data.providers.reduce(
    (sum, p) => sum + p.totalAssigned,
    0,
  );
  const quotaRemaining = data.providers.reduce(
    (sum, p) => sum + p.remainingQuota,
    0,
  );
  const monthlyCapacity = data.providers.reduce(
    (sum, p) => sum + p.monthlyQuota,
    0,
  );

  const topProviders = [...data.providers]
    .sort((a, b) => b.remainingQuota - a.remainingQuota)
    .slice(0, 3);

  const recentAssignments = data.assignments.slice(0, 3);

  return {
    totalProviders,
    activeProviders,
    totalLeads: data.totalLeads,
    totalAssignments,
    quotaRemaining,
    monthlyCapacity,
    topProviders,
    recentAssignments,
  };
}
