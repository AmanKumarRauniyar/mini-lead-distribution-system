import { HomePageView } from "@/components/home/HomePageView";
import { getDashboardSnapshot } from "@/lib/allocation";
import { summarizeSnapshot } from "@/lib/home-stats";

export default async function HomePage() {
  let stats: ReturnType<typeof summarizeSnapshot> | null = null;

  try {
    const snapshot = await getDashboardSnapshot();
    stats = summarizeSnapshot(snapshot);
  } catch {
    stats = null;
  }

  const metrics = stats
    ? [
        { label: "Active providers", value: String(stats.activeProviders) },
        { label: "Leads received", value: String(stats.totalLeads) },
        { label: "Assignments made", value: String(stats.totalAssignments) },
        { label: "Quota available", value: String(stats.quotaRemaining) },
      ]
    : [
        { label: "Active providers", value: "—" },
        { label: "Leads received", value: "—" },
        { label: "Assignments made", value: "—" },
        { label: "Quota available", value: "—" },
      ];

  const summaryCards = stats
    ? [
        { l: "Leads received", v: String(stats.totalLeads) },
        { l: "Assignments", v: String(stats.totalAssignments) },
        {
          l: "Providers available",
          v: `${stats.activeProviders}/${stats.totalProviders}`,
        },
        { l: "Quota remaining", v: String(stats.quotaRemaining) },
      ]
    : [
        { l: "Leads received", v: "—" },
        { l: "Assignments", v: "—" },
        { l: "Providers available", v: "—" },
        { l: "Quota remaining", v: "—" },
      ];

  return (
    <HomePageView
      metrics={metrics}
      summaryCards={summaryCards}
      topProviders={stats?.topProviders ?? []}
      recentAssignments={stats?.recentAssignments ?? []}
      hasStats={stats !== null}
    />
  );
}
