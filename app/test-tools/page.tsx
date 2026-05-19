"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowLeft,
  FlaskConical,
  Loader2,
  Lock,
  RefreshCw,
  Webhook,
  Zap,
} from "lucide-react";
import { useToast } from "@/components/Toast";
import { Card, CardHeader } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import type { ConcurrentLeadStressResult } from "@/lib/concurrency-test";
import {
  btnDanger,
  btnPrimary,
  btnSecondary,
  inputClass,
  labelClass,
} from "@/lib/ui";

export default function TestToolsPage() {
  const { showToast } = useToast();
  const [loading, setLoading] = useState<string | null>(null);
  const [eventKey, setEventKey] = useState(() => `reset-${Date.now()}`);
  const [log, setLog] = useState<string[]>([]);
  const [stressResult, setStressResult] =
    useState<ConcurrentLeadStressResult | null>(null);

  function appendLog(line: string) {
    setLog((prev) =>
      [`[${new Date().toLocaleTimeString()}] ${line}`, ...prev].slice(0, 50),
    );
  }

  async function resetQuotas() {
    setLoading("reset");
    try {
      const res = await fetch("/api/webhooks/reset-quota", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventKey }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error ?? "Reset failed", "error");
        return;
      }
      appendLog(
        `Reset (${data.eventKey}): processed=${!data.alreadyProcessed}, providers=${data.providersReset}`,
      );
      showToast(
        data.alreadyProcessed
          ? "Reset already applied for this event"
          : `Quotas restored for ${data.providersReset} providers`,
        "success",
      );
    } catch {
      showToast("Reset request failed", "error");
    } finally {
      setLoading(null);
    }
  }

  async function triggerWebhookMultiple() {
    setLoading("webhook");
    const key = eventKey;
    try {
      const results = await Promise.all(
        Array.from({ length: 5 }, () =>
          fetch("/api/webhooks/reset-quota", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ eventKey: key }),
          }).then((r) => r.json()),
        ),
      );
      const applied = results.filter(
        (r: { alreadyProcessed: boolean }) => !r.alreadyProcessed,
      ).length;
      appendLog(
        `5 reset requests (key=${key}): ${applied} applied, ${5 - applied} skipped`,
      );
      showToast(
        `${applied} reset applied, ${5 - applied} duplicate skipped`,
        applied === 1 ? "success" : "info",
      );
    } catch {
      showToast("Reset burst failed", "error");
    } finally {
      setLoading(null);
    }
  }

  async function generateTenLeads() {
    setLoading("leads");
    setStressResult(null);
    try {
      const res = await fetch("/api/test/concurrent-leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ count: 10, mode: "direct" }),
      });
      const data = await res.json();

      if (!res.ok) {
        showToast(data.error ?? "Load test failed", "error");
        appendLog(`Error: ${data.error}`);
        return;
      }

      setStressResult(data as ConcurrentLeadStressResult);

      appendLog(
        `${data.succeeded}/${data.requested} leads in ${data.durationMs}ms (${data.serviceName})`,
      );
      appendLog(
        `Quota change: ${data.quota.totalDecremented} (expected ${data.quota.expectedDecrement}), ok=${data.quota.consistent}`,
      );

      if (data.failures?.length) {
        for (const f of data.failures) {
          appendLog(`  fail[${f.index}]: ${f.message}`);
        }
      }

      showToast(
        data.quota.consistent && data.failed === 0
          ? "10 parallel requests completed successfully"
          : `Completed with ${data.failed} failure(s)`,
        data.quota.consistent && data.failed === 0 ? "success" : "error",
      );
    } catch {
      showToast("Load test request failed", "error");
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-2 text-sm text-zinc-500 transition hover:text-zinc-300"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to dashboard
      </Link>

      <PageHeader
        eyebrow="Internal"
        title="Developer utilities"
        description="Restricted tools for validating routing, quota resets, and high-volume intake. Not shown in customer navigation."
      />

      <div className="rounded-2xl border border-zinc-700/80 bg-zinc-900/40 px-5 py-4">
        <DevUtilitiesBanner />
      </div>

      <Card className="border-zinc-700/60">
        <CardHeader
          title="Monthly quota reset"
          description="Trigger a provider quota restore (uses event key for safe retries)"
        />
        <div className="space-y-4 p-6">
          <label className={labelClass}>
            Event reference
            <input
              className={inputClass}
              value={eventKey}
              onChange={(e) => setEventKey(e.target.value)}
            />
          </label>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={!!loading}
              onClick={() => void resetQuotas()}
              className={btnPrimary}
            >
              {loading === "reset" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              Reset quotas
            </button>
            <button
              type="button"
              disabled={!!loading}
              onClick={() => void triggerWebhookMultiple()}
              className={btnSecondary}
            >
              {loading === "webhook" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Webhook className="h-4 w-4" />
              )}
              Send 5 duplicate resets
            </button>
          </div>
        </div>
      </Card>

      <Card className="border-zinc-700/60">
        <CardHeader
          title="Parallel intake test"
          description="Creates 10 leads at once to verify routing under load"
        />
        <div className="space-y-4 p-6">
          <p className="text-sm text-zinc-400">
            Use this to simulate a burst of customer requests. Open the dashboard
            to watch assignments and quota changes in real time.
          </p>
          <button
            type="button"
            disabled={!!loading}
            onClick={() => void generateTenLeads()}
            className={btnDanger}
          >
            {loading === "leads" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Zap className="h-4 w-4" />
            )}
            Generate 10 test leads
          </button>
        </div>
      </Card>

      {stressResult && <StressResultCard result={stressResult} />}

      <Card className="border-zinc-700/60">
        <CardHeader title="Session log" description="Output from this session" />
        <ul className="max-h-64 space-y-2 overflow-y-auto p-4 font-mono text-xs text-zinc-500">
          {log.length === 0 ? (
            <li className="text-zinc-600">No output yet</li>
          ) : (
            log.map((line, i) => (
              <li
                key={i}
                className="border-b border-zinc-800/50 py-1 last:border-0"
              >
                {line}
              </li>
            ))
          )}
        </ul>
      </Card>
    </div>
  );
}

function DevUtilitiesBanner() {
  return (
    <div className="flex gap-3 text-sm text-zinc-400">
      <Lock className="mt-0.5 h-5 w-5 shrink-0 text-zinc-500" />
      <p>
        <span className="font-medium text-zinc-300">Internal access only.</span>{" "}
        These utilities exist for assignment validation and engineering QA. They
        are not part of the customer-facing product experience.
      </p>
    </div>
  );
}

function StressResultCard({ result }: { result: ConcurrentLeadStressResult }) {
  const ok = result.quota.consistent && result.failed === 0;

  return (
    <div
      className={`rounded-2xl border p-5 ${
        ok
          ? "border-emerald-500/30 bg-emerald-500/5"
          : "border-red-500/30 bg-red-500/5"
      }`}
    >
      <div className="flex items-center gap-2">
        <FlaskConical
          className={`h-5 w-5 ${ok ? "text-emerald-400" : "text-red-400"}`}
        />
        <h2 className="font-semibold text-white">Load test results</h2>
      </div>
      <ul className="mt-3 space-y-1.5 text-sm text-zinc-300">
        <li>
          {result.succeeded}/{result.requested} requests in {result.durationMs}ms
        </li>
        <li>
          Quota change: {result.quota.totalDecremented} (expected{" "}
          {result.quota.expectedDecrement}) —{" "}
          <strong className={ok ? "text-emerald-400" : "text-red-400"}>
            {result.quota.consistent ? "OK" : "Mismatch"}
          </strong>
        </li>
        <li>
          Remaining capacity: {result.quota.totalRemainingBefore} →{" "}
          {result.quota.totalRemainingAfter}
        </li>
      </ul>
      {Object.keys(result.providerAssignmentDelta).length > 0 && (
        <p className="mt-3 text-xs text-zinc-500">
          By provider:{" "}
          {Object.entries(result.providerAssignmentDelta)
            .map(([name, n]) => `${name} (−${n})`)
            .join(", ")}
        </p>
      )}
    </div>
  );
}
