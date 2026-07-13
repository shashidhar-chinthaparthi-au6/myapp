"use client";

import type { FinanceAdviceResponse } from "@myapp/shared";

function formatMoney(currency: string, amount: number) {
  return `${currency} ${amount.toLocaleString(undefined, {
    maximumFractionDigits: 0,
  })}`;
}

function Section({
  title,
  tone = "emerald",
  children,
}: {
  title: string;
  tone?: "emerald" | "sky" | "amber" | "violet";
  children: React.ReactNode;
}) {
  const tones = {
    emerald: "text-emerald-300",
    sky: "text-sky-300",
    amber: "text-amber-300",
    violet: "text-violet-300",
  };
  return (
    <div>
      <p className={`mb-1.5 font-medium ${tones[tone]}`}>{title}</p>
      {children}
    </div>
  );
}

function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="list-inside list-disc space-y-1 text-[var(--muted)]">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  );
}

export function FinanceAnalysisView({
  analysis,
  currency = "INR",
  compact = false,
}: {
  analysis: FinanceAdviceResponse;
  currency?: string;
  compact?: boolean;
}) {
  if (analysis.type === "message") {
    return (
      <p className="text-sm text-[var(--muted)]">{analysis.message}</p>
    );
  }

  const score = analysis.healthScore;
  const scoreColor =
    score == null
      ? "text-[var(--muted)]"
      : score >= 70
        ? "text-emerald-300"
        : score >= 40
          ? "text-amber-300"
          : "text-red-300";

  return (
    <div
      className={`space-y-4 text-sm ${compact ? "" : "rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4"}`}
    >
      {score != null && (
        <div className="flex items-center gap-3">
          <div
            className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 ${
              score >= 70
                ? "border-emerald-500/50 bg-emerald-500/10"
                : score >= 40
                  ? "border-amber-500/50 bg-amber-500/10"
                  : "border-red-500/50 bg-red-500/10"
            }`}
          >
            <span className={`text-lg font-bold ${scoreColor}`}>{score}</span>
          </div>
          <div>
            <p className="font-medium text-[var(--foreground)]">
              Financial health score
            </p>
            <p className="text-xs text-[var(--muted)]">
              Based on debt, savings, insurance & investments
            </p>
          </div>
        </div>
      )}

      {analysis.summary && (
        <p className="text-[var(--foreground)]">{analysis.summary}</p>
      )}

      {analysis.missingItems && analysis.missingItems.length > 0 && (
        <Section title="Missing items — add these to your profile" tone="amber">
          <BulletList items={analysis.missingItems} />
        </Section>
      )}

      {analysis.gaps && analysis.gaps.length > 0 && (
        <Section title="Gaps & risks" tone="amber">
          <BulletList items={analysis.gaps} />
        </Section>
      )}

      {analysis.priorities && analysis.priorities.length > 0 && (
        <Section title="Top priorities">
          <BulletList items={analysis.priorities} />
        </Section>
      )}

      {analysis.monthlyPlan && analysis.monthlyPlan.length > 0 && (
        <Section title="Monthly budget plan" tone="sky">
          <div className="overflow-x-auto rounded-lg border border-[var(--border)]">
            <table className="w-full min-w-[280px] text-xs">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--background)]">
                  <th className="px-3 py-2 text-left font-medium text-[var(--muted)]">
                    Category
                  </th>
                  <th className="px-3 py-2 text-right font-medium text-[var(--muted)]">
                    Amount
                  </th>
                  <th className="px-3 py-2 text-right font-medium text-[var(--muted)]">
                    %
                  </th>
                </tr>
              </thead>
              <tbody>
                {analysis.monthlyPlan.map((row, i) => (
                  <tr
                    key={i}
                    className="border-b border-[var(--border)] last:border-0"
                  >
                    <td className="px-3 py-2">
                      <span className="text-[var(--foreground)]">
                        {row.category}
                      </span>
                      {row.note && (
                        <span className="mt-0.5 block text-[var(--muted)]">
                          {row.note}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right text-[var(--foreground)]">
                      {formatMoney(currency, row.amount)}
                    </td>
                    <td className="px-3 py-2 text-right text-[var(--muted)]">
                      {row.percentage != null ? `${row.percentage}%` : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      )}

      {analysis.savingsPlan && analysis.savingsPlan.length > 0 && (
        <Section title="Savings plan" tone="emerald">
          <BulletList items={analysis.savingsPlan} />
        </Section>
      )}

      {analysis.tripPlans && analysis.tripPlans.length > 0 && (
        <Section title="Domestic trip ideas" tone="violet">
          <div className="space-y-2">
            {analysis.tripPlans.map((trip, i) => (
              <div
                key={i}
                className="rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-medium text-[var(--foreground)]">
                    {trip.destination}
                  </span>
                  <span className="text-emerald-300">
                    {formatMoney(currency, trip.estimatedBudget)}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[var(--muted)]">
                  {trip.timeframe}
                  {trip.note ? ` · ${trip.note}` : ""}
                </p>
              </div>
            ))}
          </div>
        </Section>
      )}

      {analysis.lifePlanning && analysis.lifePlanning.length > 0 && (
        <Section title="Life planning" tone="violet">
          <BulletList items={analysis.lifePlanning} />
        </Section>
      )}

      {analysis.actionItems && analysis.actionItems.length > 0 && (
        <Section title="Action items">
          <BulletList items={analysis.actionItems} />
        </Section>
      )}

      {analysis.tips && analysis.tips.length > 0 && (
        <Section title="Tips">
          <BulletList items={analysis.tips} />
        </Section>
      )}
    </div>
  );
}
