"use client";

import type { FinanceAnalysisReport } from "@myapp/shared";
import { useState } from "react";
import { FinanceAnalysisView } from "./finance-analysis-view";

export function FinanceReportVersionCard({
  report,
  isLatest = false,
}: {
  report: FinanceAnalysisReport;
  isLatest?: boolean;
}) {
  const [open, setOpen] = useState(isLatest);

  return (
    <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/5">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left"
      >
        <span className="text-xs font-medium text-emerald-200">
          Report v{report.version}
          {report.version === 1 ? " · Original" : ""}
          {isLatest ? " · Latest" : ""}
        </span>
        <span className="text-xs text-[var(--muted)]">{open ? "Hide" : "Show"}</span>
      </button>
      {open && (
        <div className="border-t border-emerald-500/20 px-3 pb-3 pt-2">
          {report.revisionNote && report.version > 1 ? (
            <p className="mb-2 text-xs text-sky-100/90">{report.revisionNote}</p>
          ) : null}
          <FinanceAnalysisView
            analysis={report.report}
            currency={report.currency}
            compact
          />
        </div>
      )}
    </div>
  );
}
