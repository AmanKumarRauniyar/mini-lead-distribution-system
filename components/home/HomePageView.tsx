import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Sparkles,
} from "lucide-react";
import { Card } from "@/components/ui/Card";
import { btnPrimary, btnSecondary } from "@/lib/ui";
import type { summarizeSnapshot } from "@/lib/home-stats";

type Stats = ReturnType<typeof summarizeSnapshot>;
type Provider = Stats["topProviders"][number];
type Assignment = Stats["recentAssignments"][number];

const features = [
  {
    title: "Instant lead routing",
    description:
      "Incoming requests are matched to the right providers automatically—no manual triage.",
  },
  {
    title: "Balanced provider workload",
    description:
      "Keep your partner network productive with fair, predictable assignment rules.",
  },
  {
    title: "Operational visibility",
    description:
      "Track quotas, availability, and recent assignments from one live workspace.",
  },
  {
    title: "Built for reliability",
    description:
      "Designed for teams that need consistent routing, even during busy periods.",
  },
] as const;

export function HomePageView({
  metrics,
  summaryCards,
  topProviders,
  recentAssignments,
  hasStats,
}: {
  metrics: { label: string; value: string }[];
  summaryCards: { l: string; v: string }[];
  topProviders: Provider[];
  recentAssignments: Assignment[];
  hasStats: boolean;
}) {
  return (
    <div className="space-y-24 pb-16">
      <section className="relative pt-8 lg:pt-16">
        <div className="mx-auto max-w-4xl text-center">
          <p className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-4 py-1.5 text-sm font-medium text-indigo-300">
            <Sparkles className="h-4 w-4" />
            Lead management for service businesses
          </p>
          <h1 className="mt-8 text-4xl font-bold tracking-tight text-white sm:text-6xl lg:text-7xl">
            Connect customers with
            <span className="block bg-gradient-to-r from-indigo-400 via-violet-400 to-emerald-400 bg-clip-text text-transparent">
              the right providers, every time
            </span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-zinc-400">
            LeadDistro helps you route inbound requests to your provider network,
            balance capacity, and monitor assignments—all in one place.
          </p>
          <HomeHeroCtas />
          <ul className="mt-12 flex flex-wrap justify-center gap-8">
            {metrics.map((m) => (
              <li key={m.label} className="text-center">
                <p className="text-2xl font-bold text-white">{m.value}</p>
                <p className="mt-1 text-xs font-medium uppercase tracking-wider text-zinc-500">
                  {m.label}
                </p>
              </li>
            ))}
          </ul>
          {!hasStats && (
            <p className="mt-6 text-sm text-zinc-600">
              Live stats unavailable—open the dashboard once your workspace is
              running.
            </p>
          )}
        </div>
      </section>

      <section>
        <Card className="overflow-hidden p-0" glow>
          <div className="border-b border-zinc-800/60 bg-zinc-900/50 px-6 py-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-zinc-400">
                Your operations workspace
              </p>
              <span className="flex items-center gap-2 text-xs text-emerald-400">
                <span className="h-2 w-2 animate-pulse-dot rounded-full bg-emerald-400" />
                {hasStats ? "Live data" : "Awaiting data"}
              </span>
            </div>
          </div>
          <div className="grid gap-px bg-zinc-800/40 sm:grid-cols-4">
            {summaryCards.map((s) => (
              <div key={s.l} className="bg-[#111827]/80 px-5 py-4">
                <p className="text-xs text-zinc-500">{s.l}</p>
                <p className="mt-1 text-xl font-bold text-white">{s.v}</p>
              </div>
            ))}
          </div>
          <div className="grid gap-4 p-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-zinc-800/50 bg-[#0b1020]/60 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Provider availability
              </p>
              <div className="mt-3 space-y-2">
                {topProviders.length === 0 ? (
                  <p className="text-sm text-zinc-600">No provider data yet</p>
                ) : (
                  topProviders.map((p) => (
                    <HomeProviderRow key={p.id} provider={p} />
                  ))
                )}
              </div>
            </div>
            <div className="rounded-2xl border border-zinc-800/50 bg-[#0b1020]/60 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Recent activity
              </p>
              <ul className="mt-3 space-y-2 text-sm text-zinc-500">
                {recentAssignments.length === 0 ? (
                  <li className="flex gap-2">
                    <Clock className="h-4 w-4 shrink-0 text-zinc-600" />
                    No assignments yet—submit a request to get started
                  </li>
                ) : (
                  recentAssignments.map((a) => (
                    <li
                      key={`${a.leadId}-${a.providerName}`}
                      className="flex gap-2"
                    >
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                      {a.customerName} assigned to {a.providerName}
                    </li>
                  ))
                )}
              </ul>
            </div>
          </div>
        </Card>
      </section>

      <section>
        <div className="text-center">
          <h2 className="text-2xl font-bold text-white sm:text-3xl">
            Everything your operations team needs
          </h2>
          <p className="mt-3 text-zinc-500">
            Manage providers, monitor capacity, and deliver leads with confidence.
          </p>
        </div>
        <div className="mt-10 grid gap-5 sm:grid-cols-2">
          {features.map((f) => (
            <Card
              key={f.title}
              className="p-6 transition hover:border-zinc-700/80"
            >
              <h3 className="text-lg font-semibold text-white">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-500">
                {f.description}
              </p>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}

function HomeHeroCtas() {
  return (
    <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
      <Link href="/request-service" className={btnPrimary}>
        Submit a request
        <ArrowRight className="h-4 w-4" />
      </Link>
      <Link href="/dashboard" className={btnSecondary}>
        Open dashboard
      </Link>
    </div>
  );
}

function HomeProviderRow({
  provider,
}: {
  provider: Provider;
}) {
  return (
    <div className="flex items-center justify-between rounded-xl bg-zinc-900/50 px-3 py-2 text-sm">
      <span className="text-zinc-300">{provider.name}</span>
      <span className="text-emerald-400/80">
        {provider.remainingQuota}/{provider.monthlyQuota} available
      </span>
    </div>
  );
}
