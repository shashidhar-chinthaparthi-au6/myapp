"use client";

import type { HealthAdviceResponse } from "@myapp/shared";

function Section({
  title,
  tone = "sky",
  children,
}: {
  title: string;
  tone?: "sky" | "emerald" | "amber" | "violet";
  children: React.ReactNode;
}) {
  const tones = {
    sky: "text-sky-300",
    emerald: "text-emerald-300",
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

export function HealthAnalysisView({
  analysis,
  compact = false,
}: {
  analysis: HealthAdviceResponse;
  compact?: boolean;
}) {
  if (analysis.type === "message") {
    return <p className="text-sm text-[var(--muted)]">{analysis.message}</p>;
  }

  const score = analysis.wellnessScore;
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
      className={`space-y-4 text-sm ${compact ? "" : "rounded-xl border border-sky-500/30 bg-sky-500/5 p-4"}`}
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
            <p className="font-medium">Wellness score</p>
            <p className="text-xs text-[var(--muted)]">Out of 100</p>
          </div>
        </div>
      )}

      {analysis.summary && (
        <p className="text-[var(--foreground)]">{analysis.summary}</p>
      )}

      {analysis.missingItems?.length ? (
        <Section title="Missing data">
          <BulletList items={analysis.missingItems} />
        </Section>
      ) : null}

      {analysis.gaps?.length ? (
        <Section title="Care gaps" tone="amber">
          <BulletList items={analysis.gaps} />
        </Section>
      ) : null}

      {analysis.priorities?.length ? (
        <Section title="Priorities">
          <BulletList items={analysis.priorities} />
        </Section>
      ) : null}

      {analysis.carePlan?.length ? (
        <Section title="Care plan" tone="violet">
          <div className="overflow-x-auto rounded-lg border border-[var(--border)]">
            <table className="min-w-full text-left text-xs">
              <thead className="bg-[var(--background)] text-[var(--muted)]">
                <tr>
                  <th className="px-3 py-2">Category</th>
                  <th className="px-3 py-2">Action</th>
                  <th className="px-3 py-2">Frequency</th>
                </tr>
              </thead>
              <tbody>
                {analysis.carePlan.map((row, i) => (
                  <tr key={i} className="border-t border-[var(--border)]">
                    <td className="px-3 py-2">{row.category}</td>
                    <td className="px-3 py-2">{row.action}</td>
                    <td className="px-3 py-2 text-[var(--muted)]">
                      {row.frequency ?? row.note ?? "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      ) : null}

      {analysis.preventivePlan?.length ? (
        <Section title="Preventive care" tone="emerald">
          <BulletList items={analysis.preventivePlan} />
        </Section>
      ) : null}

      {analysis.actionItems?.length ? (
        <Section title="Action items">
          <BulletList items={analysis.actionItems} />
        </Section>
      ) : null}

      {analysis.tips?.length ? (
        <Section title="Tips" tone="sky">
          <BulletList items={analysis.tips} />
        </Section>
      ) : null}
    </div>
  );
}
