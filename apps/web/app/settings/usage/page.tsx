"use client";

import { RequireAuth } from "@/components/require-auth";
import { createApiClient } from "@myapp/shared";
import type {
  AIProviderId,
  AIUsageSummary,
  ProviderUsageSummary,
} from "@myapp/shared";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

const api = createApiClient("");

const PROVIDER_NAMES: Record<AIProviderId, string> = {
  sarvam: "Sarvam AI",
  openai: "OpenAI",
  anthropic: "Anthropic",
};

export default function UsagePage() {
  return (
    <RequireAuth>
      <UsageContent />
    </RequireAuth>
  );
}

function UsageContent() {
  const [summary, setSummary] = useState<AIUsageSummary>();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();
  const [limits, setLimits] = useState<
    Record<AIProviderId, { tokens: string; cost: string }>
  >({
    sarvam: { tokens: "", cost: "" },
    openai: { tokens: "", cost: "" },
    anthropic: { tokens: "", cost: "" },
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.getAIUsage();
      setSummary(data);
      setLimits({
        sarvam: {
          tokens: String(data.providers.find((p) => p.provider === "sarvam")?.limits.monthlyTokenLimit ?? ""),
          cost: String(data.providers.find((p) => p.provider === "sarvam")?.limits.monthlyCostLimitUsd ?? ""),
        },
        openai: {
          tokens: String(data.providers.find((p) => p.provider === "openai")?.limits.monthlyTokenLimit ?? ""),
          cost: String(data.providers.find((p) => p.provider === "openai")?.limits.monthlyCostLimitUsd ?? ""),
        },
        anthropic: {
          tokens: String(data.providers.find((p) => p.provider === "anthropic")?.limits.monthlyTokenLimit ?? ""),
          cost: String(data.providers.find((p) => p.provider === "anthropic")?.limits.monthlyCostLimitUsd ?? ""),
        },
      });
      setError(undefined);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function saveLimits(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.updateAIUsageLimits({
        sarvam: {
          monthlyTokenLimit: Number(limits.sarvam.tokens) || 500_000,
          monthlyCostLimitUsd: Number(limits.sarvam.cost) || undefined,
        },
        openai: {
          monthlyTokenLimit: Number(limits.openai.tokens) || 200_000,
          monthlyCostLimitUsd: Number(limits.openai.cost) || undefined,
        },
        anthropic: {
          monthlyTokenLimit: Number(limits.anthropic.tokens) || 200_000,
          monthlyCostLimitUsd: Number(limits.anthropic.cost) || undefined,
        },
      });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-6 py-8 text-[var(--muted)]">
        Loading usage...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-6 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Usage & Billing</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Detailed token usage and estimated costs per provider for{" "}
            {summary?.period}. Resets{" "}
            {summary ? new Date(summary.resetsAt).toLocaleDateString() : "—"}.
          </p>
        </div>
        <Link
          href="/settings/providers"
          className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm"
        >
          AI providers →
        </Link>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {error}
        </div>
      )}

      {summary && (
        <>
          <div className="mb-8 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <p className="text-xs text-[var(--muted)]">Total tokens (month)</p>
              <p className="mt-1 text-2xl font-semibold">
                {summary.totalTokens.toLocaleString()}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <p className="text-xs text-[var(--muted)]">Est. total cost (USD)</p>
              <p className="mt-1 text-2xl font-semibold">
                ${summary.totalCostUsd.toFixed(4)}
              </p>
            </div>
          </div>

          <div className="mb-10 space-y-4">
            {summary.providers.map((p) => (
              <ProviderUsageCard key={p.provider} data={p} />
            ))}
          </div>

          <form
            onSubmit={saveLimits}
            className="mb-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5"
          >
            <h2 className="mb-4 font-medium">Monthly restrictions</h2>
            <p className="mb-4 text-sm text-[var(--muted)]">
              When a limit is hit, AI chat shows a popup and blocks further
              requests until the next billing period.
            </p>
            <div className="space-y-4">
              {(["sarvam", "openai", "anthropic"] as AIProviderId[]).map(
                (id) => (
                  <div
                    key={id}
                    className="grid gap-3 rounded-lg border border-[var(--border)] bg-[var(--background)] p-3 sm:grid-cols-3"
                  >
                    <p className="self-center font-medium sm:col-span-1">
                      {PROVIDER_NAMES[id]}
                    </p>
                    <label className="text-sm">
                      <span className="mb-1 block text-[var(--muted)]">
                        Token limit
                      </span>
                      <input
                        type="number"
                        min={1000}
                        value={limits[id].tokens}
                        onChange={(e) =>
                          setLimits({
                            ...limits,
                            [id]: { ...limits[id], tokens: e.target.value },
                          })
                        }
                        className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2"
                      />
                    </label>
                    <label className="text-sm">
                      <span className="mb-1 block text-[var(--muted)]">
                        Cost limit (USD)
                      </span>
                      <input
                        type="number"
                        min={0}
                        step={0.01}
                        value={limits[id].cost}
                        onChange={(e) =>
                          setLimits({
                            ...limits,
                            [id]: { ...limits[id], cost: e.target.value },
                          })
                        }
                        className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2"
                      />
                    </label>
                  </div>
                )
              )}
            </div>
            <button
              type="submit"
              disabled={saving}
              className="mt-4 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save restrictions"}
            </button>
          </form>

          <section>
            <h2 className="mb-4 font-medium">Recent requests</h2>
            {summary.recentLogs.length === 0 ? (
              <p className="text-sm text-[var(--muted)]">No AI requests yet.</p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-[var(--border)]">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead className="border-b border-[var(--border)] bg-[var(--surface)] text-[var(--muted)]">
                    <tr>
                      <th className="px-4 py-2 font-medium">Time</th>
                      <th className="px-4 py-2 font-medium">Provider</th>
                      <th className="px-4 py-2 font-medium">Feature</th>
                      <th className="px-4 py-2 font-medium">Tokens</th>
                      <th className="px-4 py-2 font-medium">Cost</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.recentLogs.map((log) => (
                      <tr
                        key={log.id}
                        className="border-b border-[var(--border)] last:border-0"
                      >
                        <td className="px-4 py-2 text-[var(--muted)]">
                          {new Date(log.createdAt).toLocaleString()}
                        </td>
                        <td className="px-4 py-2">
                          {PROVIDER_NAMES[log.provider]} / {log.model}
                        </td>
                        <td className="px-4 py-2 capitalize">{log.feature}</td>
                        <td className="px-4 py-2">
                          {log.totalTokens.toLocaleString()}
                          <span className="text-xs text-[var(--muted)]">
                            {" "}
                            ({log.promptTokens} in / {log.completionTokens} out)
                          </span>
                        </td>
                        <td className="px-4 py-2">
                          ${log.estimatedCostUsd.toFixed(6)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function ProviderUsageCard({ data }: { data: ProviderUsageSummary }) {
  const overLimit = data.isOverTokenLimit || data.isOverCostLimit;

  return (
    <div
      className={`rounded-xl border bg-[var(--surface)] p-5 ${
        overLimit ? "border-amber-500/50" : "border-[var(--border)]"
      }`}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-medium">{PROVIDER_NAMES[data.provider]}</h3>
        {overLimit && (
          <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-xs text-amber-200">
            Limit reached
          </span>
        )}
      </div>

      <div className="mb-3 grid gap-3 text-sm sm:grid-cols-4">
        <Stat label="Requests" value={String(data.requestCount)} />
        <Stat
          label="Tokens"
          value={`${data.totalTokens.toLocaleString()} / ${data.limits.monthlyTokenLimit.toLocaleString()}`}
        />
        <Stat
          label="Est. cost"
          value={`$${data.estimatedCostUsd.toFixed(4)}${
            data.limits.monthlyCostLimitUsd
              ? ` / $${data.limits.monthlyCostLimitUsd.toFixed(2)}`
              : ""
          }`}
        />
        <Stat
          label="In / out"
          value={`${data.promptTokens.toLocaleString()} / ${data.completionTokens.toLocaleString()}`}
        />
      </div>

      <div className="space-y-2">
        <UsageBar
          label="Token usage"
          percent={data.tokenLimitPercent}
          over={data.isOverTokenLimit}
        />
        {data.limits.monthlyCostLimitUsd != null && (
          <UsageBar
            label="Cost usage"
            percent={data.costLimitPercent}
            over={data.isOverCostLimit}
          />
        )}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-[var(--muted)]">{label}</p>
      <p className="mt-0.5 font-medium">{value}</p>
    </div>
  );
}

function UsageBar({
  label,
  percent,
  over,
}: {
  label: string;
  percent: number;
  over: boolean;
}) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs text-[var(--muted)]">
        <span>{label}</span>
        <span>{percent.toFixed(1)}%</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-[var(--background)]">
        <div
          className={`h-full rounded-full transition-all ${
            over ? "bg-amber-500" : "bg-[var(--accent)]"
          }`}
          style={{ width: `${Math.min(100, percent)}%` }}
        />
      </div>
    </div>
  );
}
