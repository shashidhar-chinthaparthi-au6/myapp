"use client";

import type { FinanceMonthlyPlanItem } from "@myapp/shared";

function formatMoney(currency: string, amount: number) {
  return `${currency} ${amount.toLocaleString(undefined, {
    maximumFractionDigits: 0,
  })}`;
}

export function FinanceMonthlyPlanTable({
  rows,
  currency = "INR",
  compact = false,
}: {
  rows: FinanceMonthlyPlanItem[];
  currency?: string;
  compact?: boolean;
}) {
  if (!rows.length) return null;

  const total = rows.reduce((sum, row) => sum + row.amount, 0);

  return (
    <div
      className={`overflow-x-auto rounded-lg border border-[var(--border)] ${
        compact ? "text-xs" : "text-sm"
      }`}
    >
      <table className="w-full min-w-[260px]">
        <thead>
          <tr className="border-b border-[var(--border)] bg-[var(--background)]">
            <th className="px-2 py-1.5 text-left font-medium text-[var(--muted)]">
              Category
            </th>
            <th className="px-2 py-1.5 text-right font-medium text-[var(--muted)]">
              Amount
            </th>
            {!compact && (
              <th className="px-2 py-1.5 text-right font-medium text-[var(--muted)]">
                %
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr
              key={i}
              className="border-b border-[var(--border)] last:border-0"
            >
              <td className="px-2 py-1.5 text-[var(--foreground)]">
                {row.category}
                {row.note ? (
                  <span className="mt-0.5 block text-[var(--muted)]">
                    {row.note}
                  </span>
                ) : null}
              </td>
              <td className="px-2 py-1.5 text-right text-[var(--foreground)]">
                {formatMoney(currency, row.amount)}
              </td>
              {!compact && (
                <td className="px-2 py-1.5 text-right text-[var(--muted)]">
                  {row.percentage != null ? `${row.percentage}%` : "—"}
                </td>
              )}
            </tr>
          ))}
          <tr className="bg-[var(--background)] font-medium">
            <td className="px-2 py-1.5 text-[var(--foreground)]">Total</td>
            <td className="px-2 py-1.5 text-right text-emerald-300">
              {formatMoney(currency, total)}
            </td>
            {!compact && <td className="px-2 py-1.5" />}
          </tr>
        </tbody>
      </table>
    </div>
  );
}
