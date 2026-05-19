"use client";

import { useMemo } from "react";
import Link from "next/link";
import {
  Activity,
  AlertCircle,
  Loader2,
  RefreshCw,
  Server,
  Users,
  Zap,
} from "lucide-react";
import { ActivityFeed } from "@/components/dashboard/ActivityFeed";
import { DispatchLog, type DispatchRow } from "@/components/dashboard/DispatchLog";
import { EngineStatus } from "@/components/dashboard/EngineStatus";
import { OpsPanel } from "@/components/dashboard/OpsPanel";
import { ProviderRegistry } from "@/components/dashboard/ProviderRegistry";
import { QueueHealth } from "@/components/dashboard/QueueHealth";
import { SystemHealth } from "@/components/dashboard/SystemHealth";
import { LiveBadge } from "@/components/ui/LiveBadge";
import { PageHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatCard } from "@/components/ui/StatCard";
import { useActivityFeed } from "@/hooks/useActivityFeed";
import { useDashboardSSE } from "@/hooks/useDashboardSSE";
import type { DashboardSnapshot } from "@/types/dashboard";
import type { SseMessage } from "@/types/sse";
import {
  deriveEngineState,
  deriveProviderRows,
  deriveServicePoolHealth,
  formatTsShort,
} from "@/lib/dashboard-view";
import { btnGhost, btnSecondary } from "@/lib/ui";

export default function DashboardPage() {
  const { data, status, error, lastEventAt, lastEventType, reconnect } =
    useDashboardSSE();

  if (!data) {
    return (
      <DashboardLoading
        status={status}
        error={error}
        reconnect={reconnect}
      />
    );
  }

  return (
    <DashboardView
      data={data}
      status={status}
      error={error}
      lastEventAt={lastEventAt}
      lastEventType={lastEventType}
      reconnect={reconnect}
    />
  );
}

function DashboardLoading({
  status,
  error,
  reconnect,
}: {
  status: string;
  error: string | null;
  reconnect: () => void;
}) {
  const badgeStatus =
    status === "live"
      ? ("live" as const)
      : status === "error"
        ? ("error" as const)
        : status === "reconnecting"
          ? ("reconnecting" as const)
          : ("connecting" as const);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Overview"
        title="Dashboard"
        description="Syncing your live workspace…"
        action={<LiveBadge status={badgeStatus} />}
      />
      <DashboardSkeletonGrid />
      {(error || status !== "live") && (
        <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-zinc-800/80 bg-zinc-900/40 px-5 py-4">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-400" />
          <p className="flex-1 text-sm text-zinc-400">
            {error ?? "Connecting to live updates…"}
          </p>
          <button type="button" onClick={reconnect} className={btnSecondary}>
            <RefreshCw className="h-4 w-4" />
            Reconnect
          </button>
        </div>
      )}
    </div>
  );
}

function DashboardSkeletonGrid() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <Skeleton key={i} className="h-36 rounded-3xl" />
      ))}
    </div>
  );
}

function DashboardView({
  data,
  status,
  error,
  lastEventAt,
  lastEventType,
  reconnect,
}: {
  data: DashboardSnapshot;
  status: "connecting" | "live" | "reconnecting" | "error";
  error: string | null;
  lastEventAt: string | null;
  lastEventType: SseMessage["type"] | null;
  reconnect: () => void;
}) {
  const sseLive = status === "live";
  const { feed } = useActivityFeed(data, lastEventType, lastEventAt, status);

  const providerRows = useMemo(
    () => deriveProviderRows(data.providers, data.assignments),
    [data],
  );
  const pools = useMemo(
    () => deriveServicePoolHealth(data.providers),
    [data.providers],
  );
  const engineState = useMemo(
    () => deriveEngineState(data, sseLive, lastEventAt),
    [data, sseLive, lastEventAt],
  );
  const dispatchRows = useMemo(() => buildDispatchLog(data), [data]);
  const lastAllocationAt = data.assignments[0]?.assignedAt ?? null;

  const totalAssignments = data.providers.reduce(
    (s, p) => s + p.totalAssigned,
    0,
  );
  const totalRemaining = data.providers.reduce(
    (s, p) => s + p.remainingQuota,
    0,
  );
  const exhaustedCount = data.providers.filter(
    (p) => p.remainingQuota <= 0,
  ).length;
  const activeProviders = data.providers.filter(
    (p) => p.remainingQuota > 0,
  ).length;

  const healthRows = [
    {
      name: "Lead management",
      ok: true,
      detail: "Operational",
    },
    {
      name: "Live updates",
      ok: sseLive,
      detail: sseLive
        ? "Connected"
        : status === "reconnecting"
          ? "Reconnecting"
          : "Offline",
    },
    {
      name: "Automated routing",
      ok: true,
      detail:
        engineState === "idle"
          ? "Ready"
          : engineState === "running"
            ? "Active"
            : "Assigning leads",
    },
    {
      name: "Quota management",
      ok: true,
      detail: "Available",
    },
  ];

  return (
    <div className="space-y-8 pb-8">
      <PageHeader
        eyebrow="Overview"
        title="Dashboard"
        description="Monitor providers, service capacity, and recent assignments in real time."
        action={
          <DashboardHeaderActions
            status={status}
            lastEventAt={lastEventAt}
            reconnect={reconnect}
          />
        }
      />

      {error && status !== "live" && (
        <DashboardErrorBanner error={error} />
      )}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total leads"
          value={data.totalLeads}
          icon={Zap}
          accent="indigo"
          description="Customer requests received"
        />
        <StatCard
          title="Assignments"
          value={totalAssignments}
          icon={Users}
          accent="blue"
          description="Total provider matches"
        />
        <StatCard
          title="Quota remaining"
          value={totalRemaining}
          icon={Activity}
          accent="emerald"
          description={`${activeProviders} providers with capacity`}
        />
        <StatCard
          title="At capacity"
          value={exhaustedCount}
          icon={Server}
          accent="amber"
          description={
            exhaustedCount > 0 ? "At monthly limit" : "All providers active"
          }
        />
      </section>

      <section className="grid gap-6 lg:grid-cols-[1fr_minmax(320px,380px)]">
        <div className="space-y-6">
          <OpsPanel
            title="Provider overview"
            description="Availability, quotas, and assignment history for each partner"
          >
            <ProviderRegistry rows={providerRows} />
          </OpsPanel>

          <OpsPanel
            title="Service pools"
            description="Capacity and routing status by service line"
          >
            <QueueHealth pools={pools} />
          </OpsPanel>

          <OpsPanel
            title="Recent assignments"
            description="Latest customer requests matched to providers"
          >
            <DispatchLog rows={dispatchRows} />
          </OpsPanel>
        </div>

        <div className="space-y-6">
          <OpsPanel title="Routing activity">
            <EngineStatus
              state={engineState}
              lastAllocationAt={lastAllocationAt}
              totalLeads={data.totalLeads}
            />
          </OpsPanel>

          <OpsPanel title="Service status">
            <SystemHealth rows={healthRows} />
          </OpsPanel>

          <OpsPanel
            title="Live activity"
            description="Updates as requests are received and providers are matched"
            className="lg:sticky lg:top-24"
            action={
              <Link href="/request-service" className={btnGhost}>
                New request
              </Link>
            }
          >
            <ActivityFeed entries={feed} />
          </OpsPanel>
        </div>
      </section>
    </div>
  );
}

function DashboardErrorBanner({ error }: { error: string }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-amber-500/25 bg-amber-500/5 px-5 py-4">
      <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
      <p className="text-sm text-amber-200/90">{error}</p>
    </div>
  );
}

function DashboardHeaderActions({
  status,
  lastEventAt,
  reconnect,
}: {
  status: "connecting" | "live" | "reconnecting" | "error";
  lastEventAt: string | null;
  reconnect: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      {lastEventAt && (
        <span className="hidden text-xs text-zinc-500 sm:inline">
          Updated {formatTsShort(lastEventAt)}
        </span>
      )}
      <LiveBadge status={status} />
      {status !== "live" && (
        <button
          type="button"
          onClick={reconnect}
          className={btnSecondary}
          aria-label="Reconnect live updates"
        >
          <RefreshCw className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

function buildDispatchLog(data: DashboardSnapshot): DispatchRow[] {
  const map = new Map<string, DispatchRow>();

  for (const a of data.assignments) {
    const ex = map.get(a.leadId);
    if (ex) {
      if (!ex.providers.includes(a.providerName)) {
        ex.providers.push(a.providerName);
      }
    } else {
      map.set(a.leadId, {
        leadId: a.leadId,
        customerName: a.customerName,
        serviceName: a.serviceName,
        providers: [a.providerName],
        assignedAt: a.assignedAt,
      });
    }
  }

  return Array.from(map.values())
    .sort(
      (a, b) =>
        new Date(b.assignedAt).getTime() - new Date(a.assignedAt).getTime(),
    )
    .slice(0, 25);
}
