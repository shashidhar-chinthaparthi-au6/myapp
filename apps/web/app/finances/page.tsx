"use client";

import { FinanceAdvicePanel } from "@/components/finance-advice-panel";
import { FinanceGoalsPanel } from "@/components/finance-goals-panel";
import { RequireAuth } from "@/components/require-auth";
import { createApiClient, isUsageLimitError } from "@myapp/shared";
import type {
  CreateFinanceItemInput,
  DebtCategory,
  FinanceAnalysisReport,
  FinanceAnalysisReportSummary,
  FinanceItem,
  FinanceOverview,
  InvestmentCategory,
  RecordDebtPaymentInput,
  UpdateFinanceItemInput,
  UsageLimitExceededDetails,
} from "@myapp/shared";
import { useCallback, useEffect, useState } from "react";
import { UsageLimitModal } from "@/components/usage-limit-modal";

const api = createApiClient("");

type FinanceTab =
  | "overview"
  | "salary"
  | "debts"
  | "cards"
  | "monthly"
  | "investments"
  | "goals"
  | "reports";
type InvestmentSubTab = InvestmentCategory;
type DebtSubTab = DebtCategory;

function formatMoney(currency: string, amount: number) {
  return `${currency} ${amount.toLocaleString(undefined, {
    maximumFractionDigits: 0,
  })}`;
}

function parseOptionalRate(value: string): number | undefined {
  const trimmed = value.trim();
  if (!trimmed || trimmed === ".") return undefined;
  const parsed = Number.parseFloat(trimmed);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function getEmptyItemForm(
  tab: FinanceTab,
  debtSubTab: DebtCategory,
  investmentSubTab: InvestmentCategory
): CreateFinanceItemInput {
  return {
    type:
      tab === "monthly"
        ? "monthly_expense"
        : tab === "cards"
          ? "credit_card"
          : tab === "debts"
            ? "debt"
            : "investment",
    debtCategory: debtSubTab,
    investmentCategory: investmentSubTab,
    name: "",
    amount: 0,
    notes: "",
  };
}

function buildUpdatePayload(
  tab: FinanceTab,
  itemForm: CreateFinanceItemInput,
  debtSubTab: DebtCategory,
  investmentSubTab: InvestmentCategory
): UpdateFinanceItemInput {
  const base = {
    name: itemForm.name.trim(),
    amount: itemForm.amount,
    notes: itemForm.notes ?? "",
  };

  if (tab === "monthly") return base;

  if (tab === "cards") {
    return {
      ...base,
      creditLimit: itemForm.creditLimit,
      interestRate: itemForm.interestRate,
      monthlyPayment: itemForm.monthlyPayment,
    };
  }

  if (tab === "debts") {
    return {
      ...base,
      monthlyPayment: itemForm.monthlyPayment,
      ...(debtSubTab === "bank_emi"
        ? {
            interestRate: itemForm.interestRate,
            startDate: itemForm.startDate,
            endDate: itemForm.endDate,
          }
        : {}),
    };
  }

  return {
    ...base,
    expectedReturn: itemForm.expectedReturn,
    ...(investmentSubTab === "insurance" || investmentSubTab === "sip"
      ? { monthlyPayment: itemForm.monthlyPayment }
      : {}),
  };
}

function formatReportDate(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function paymentStatusLabel(status?: FinanceItem["paymentStatus"]) {
  switch (status) {
    case "fully_paid":
      return "Fully paid";
    case "partially_paid":
      return "Partially paid";
    default:
      return "Active";
  }
}

function paymentStatusTone(status?: FinanceItem["paymentStatus"]) {
  switch (status) {
    case "fully_paid":
      return "bg-emerald-500/20 text-emerald-300";
    case "partially_paid":
      return "bg-amber-500/20 text-amber-300";
    default:
      return "bg-[var(--background)] text-[var(--muted)]";
  }
}

export default function FinancesPage() {
  return (
    <RequireAuth>
      <FinancesContent />
    </RequireAuth>
  );
}

function FinancesContent() {
  const [tab, setTab] = useState<FinanceTab>("overview");
  const [investmentSubTab, setInvestmentSubTab] =
    useState<InvestmentSubTab>("other");
  const [debtSubTab, setDebtSubTab] = useState<DebtSubTab>("bank_emi");
  const [overview, setOverview] = useState<FinanceOverview>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [savingPaymentId, setSavingPaymentId] = useState<string>();
  const [analyzing, setAnalyzing] = useState(false);
  const [reports, setReports] = useState<FinanceAnalysisReportSummary[]>([]);
  const [reportsLoading, setReportsLoading] = useState(false);
  const [selectedReport, setSelectedReport] = useState<FinanceAnalysisReport>();
  const [selectedReportId, setSelectedReportId] = useState<string>();
  const [coachOpen, setCoachOpen] = useState(false);
  const [goalsRefreshKey, setGoalsRefreshKey] = useState(0);
  const [usageLimit, setUsageLimit] = useState<UsageLimitExceededDetails | null>(
    null
  );

  const [salary, setSalary] = useState("");
  const [currency, setCurrency] = useState("INR");
  const [salaryNotes, setSalaryNotes] = useState("");

  const [itemForm, setItemForm] = useState<CreateFinanceItemInput>({
    type: "debt",
    debtCategory: "bank_emi",
    investmentCategory: "other",
    name: "",
    amount: 0,
    notes: "",
  });
  const [editingItemId, setEditingItemId] = useState<string>();

  const load = useCallback(async () => {
    setLoading(true);
    setError(undefined);
    try {
      const data = await api.getFinanceOverview();
      setOverview(data);
      setSalary(String(data.profile.monthlySalary || ""));
      setCurrency(data.profile.currency || "INR");
      setSalaryNotes(data.profile.salaryNotes || "");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadReports = useCallback(async () => {
    setReportsLoading(true);
    try {
      const data = await api.getFinanceAnalysisReports();
      setReports(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load reports");
    } finally {
      setReportsLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (tab === "reports") {
      loadReports();
    }
  }, [tab, loadReports]);

  useEffect(() => {
    setEditingItemId(undefined);
    setItemForm(getEmptyItemForm(tab, debtSubTab, investmentSubTab));
  }, [tab]);

  useEffect(() => {
    if (editingItemId) return;
    setItemForm(getEmptyItemForm(tab, debtSubTab, investmentSubTab));
  }, [debtSubTab, investmentSubTab, editingItemId, tab]);

  function cancelEdit() {
    setEditingItemId(undefined);
    setItemForm(getEmptyItemForm(tab, debtSubTab, investmentSubTab));
  }

  function startEditItem(item: FinanceItem) {
    setEditingItemId(item.id);
    setItemForm({
      type: item.type,
      debtCategory: item.debtCategory ?? "bank_emi",
      investmentCategory: item.investmentCategory ?? "other",
      name: item.name,
      amount: item.amount,
      notes: item.notes,
      interestRate: item.interestRate,
      creditLimit: item.creditLimit,
      monthlyPayment: item.monthlyPayment,
      startDate: item.startDate,
      endDate: item.endDate,
      expectedReturn: item.expectedReturn,
    });
    if (item.type === "debt" && item.debtCategory) {
      setDebtSubTab(item.debtCategory);
    }
    if (item.type === "investment" && item.investmentCategory) {
      setInvestmentSubTab(item.investmentCategory);
    }
  }

  async function saveSalary(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(undefined);
    try {
      await api.upsertFinanceProfile({
        monthlySalary: Number(salary) || 0,
        currency,
        salaryNotes,
      });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save salary");
    } finally {
      setSaving(false);
    }
  }

  async function saveItem(e: React.FormEvent) {
    e.preventDefault();
    if (!itemForm.name.trim()) return;
    setSaving(true);
    setError(undefined);
    try {
      if (editingItemId) {
        await api.updateFinanceItem(
          editingItemId,
          buildUpdatePayload(tab, itemForm, debtSubTab, investmentSubTab)
        );
        cancelEdit();
      } else {
        const payload: CreateFinanceItemInput =
          tab === "monthly"
            ? {
                type: "monthly_expense",
                name: itemForm.name.trim(),
                amount: itemForm.amount,
                notes: itemForm.notes ?? "",
              }
            : tab === "cards"
              ? {
                  type: "credit_card",
                  name: itemForm.name.trim(),
                  amount: itemForm.amount,
                  notes: itemForm.notes ?? "",
                  creditLimit: itemForm.creditLimit,
                  interestRate: itemForm.interestRate,
                  monthlyPayment: itemForm.monthlyPayment,
                }
            : tab === "debts"
            ? {
                type: "debt",
                debtCategory: debtSubTab,
                name: itemForm.name.trim(),
                amount: itemForm.amount,
                notes: itemForm.notes ?? "",
                monthlyPayment: itemForm.monthlyPayment,
                ...(debtSubTab === "bank_emi"
                  ? {
                      interestRate: itemForm.interestRate,
                      startDate: itemForm.startDate,
                      endDate: itemForm.endDate,
                    }
                  : {}),
              }
            : {
                type: "investment",
                investmentCategory: investmentSubTab,
                name: itemForm.name.trim(),
                amount: itemForm.amount,
                notes: itemForm.notes ?? "",
                expectedReturn: itemForm.expectedReturn,
                ...(investmentSubTab === "insurance" || investmentSubTab === "sip"
                  ? { monthlyPayment: itemForm.monthlyPayment }
                  : {}),
              };

        await api.createFinanceItem(payload);
        setItemForm(getEmptyItemForm(tab, debtSubTab, investmentSubTab));
      }
      await load();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : editingItemId
            ? "Failed to update item"
            : "Failed to add item"
      );
    } finally {
      setSaving(false);
    }
  }

  async function runAnalysis() {
    setAnalyzing(true);
    setError(undefined);
    try {
      const saved = await api.analyzeFinances();
      setSelectedReport(saved);
      setSelectedReportId(saved.id);
      setTab("reports");
      setCoachOpen(true);
      await loadReports();
    } catch (e) {
      if (isUsageLimitError(e)) {
        setUsageLimit(e.details);
      } else {
        setError(e instanceof Error ? e.message : "Analysis failed");
      }
    } finally {
      setAnalyzing(false);
    }
  }

  async function openReport(id: string) {
    setSelectedReportId(id);
    setSelectedReport(undefined);
    setError(undefined);
    try {
      const report = await api.getFinanceAnalysisReport(id);
      setSelectedReport(report);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load report");
    }
  }

  async function deleteReport(id: string) {
    const summary = reports.find((report) => report.id === id);
    const versionCount = summary?.versionCount ?? 1;
    const message =
      versionCount > 1
        ? `Delete this report and all ${versionCount} versions? Chat history will also be removed.`
        : "Delete this saved report and its chat history?";
    if (!confirm(message)) return;
    try {
      await api.deleteFinanceAnalysisReport(id);
      const rootId = summary?.rootReportId ?? id;
      if (
        selectedReportId === id ||
        selectedReport?.rootReportId === rootId ||
        selectedReport?.id === id
      ) {
        setSelectedReport(undefined);
        setSelectedReportId(undefined);
      }
      await loadReports();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to delete report");
    }
  }

  async function deleteItem(id: string) {
    if (!confirm("Remove this entry?")) return;
    try {
      await api.deleteFinanceItem(id);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to delete");
    }
  }

  async function recordPayment(id: string, input: RecordDebtPaymentInput) {
    setSavingPaymentId(id);
    setError(undefined);
    try {
      await api.recordDebtPayment(id, input);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to record payment");
    } finally {
      setSavingPaymentId(undefined);
    }
  }

  const bankEmiDebts =
    overview?.items.filter(
      (i) => i.type === "debt" && i.debtCategory !== "personal"
    ) ?? [];
  const personalDebts =
    overview?.items.filter(
      (i) => i.type === "debt" && i.debtCategory === "personal"
    ) ?? [];
  const monthlyExpenses =
    overview?.items.filter((i) => i.type === "monthly_expense") ?? [];
  const creditCards =
    overview?.items.filter((i) => i.type === "credit_card") ?? [];
  const insurance =
    overview?.items.filter(
      (i) => i.type === "investment" && i.investmentCategory === "insurance"
    ) ?? [];
  const sipInvestments =
    overview?.items.filter(
      (i) => i.type === "investment" && i.investmentCategory === "sip"
    ) ?? [];
  const otherInvestments =
    overview?.items.filter(
      (i) =>
        i.type === "investment" &&
        (i.investmentCategory ?? "other") === "other"
    ) ?? [];

  const isEditing = Boolean(editingItemId);

  return (
    <div className="mx-auto max-w-4xl px-6 pb-80 pt-8">
      <UsageLimitModal
        details={usageLimit}
        onClose={() => setUsageLimit(null)}
      />
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Finances</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Track salary, debts, and investments — get AI suggestions to improve
            your financial health.
          </p>
        </div>
        <button
          type="button"
          disabled={analyzing || loading}
          onClick={runAnalysis}
          className="shrink-0 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-emerald-900/30 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-50"
        >
          {analyzing ? "Analyzing..." : "Analyze & Suggest"}
        </button>
      </div>

      <div className="mb-6 flex flex-wrap rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1">
        {(
          [
            ["overview", "Overview"],
            ["salary", "Salary"],
            ["debts", "Debts"],
            ["cards", "Cards"],
            ["monthly", "Monthly"],
            ["investments", "Investments"],
            ["goals", "Goals"],
            ["reports", "Reports"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`min-w-[4.5rem] flex-1 rounded-lg py-2.5 text-sm font-medium transition-colors ${
              tab === key
                ? "bg-emerald-600 text-white"
                : "text-[var(--muted)] hover:text-white"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-[var(--muted)]">Loading...</p>
      ) : (
        <>
          {tab === "overview" && overview && (
            <OverviewTab
              summary={overview}
              bankEmiDebts={bankEmiDebts}
              personalDebts={personalDebts}
              creditCards={creditCards}
              monthlyExpenses={monthlyExpenses}
              insurance={insurance}
              sipInvestments={sipInvestments}
              otherInvestments={otherInvestments}
            />
          )}

          {tab === "salary" && (
            <form
              onSubmit={saveSalary}
              className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"
            >
              <h2 className="mb-4 font-medium">Monthly salary</h2>
              <div className="mb-3 grid gap-3 sm:grid-cols-2">
                <label className="block text-sm">
                  <span className="mb-1 block text-[var(--muted)]">Amount</span>
                  <input
                    type="number"
                    min={0}
                    value={salary}
                    onChange={(e) => setSalary(e.target.value)}
                    className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                  />
                </label>
                <label className="block text-sm">
                  <span className="mb-1 block text-[var(--muted)]">Currency</span>
                  <input
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value.toUpperCase())}
                    className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                  />
                </label>
              </div>
              <label className="mb-4 block text-sm">
                <span className="mb-1 block text-[var(--muted)]">Notes</span>
                <textarea
                  value={salaryNotes}
                  onChange={(e) => setSalaryNotes(e.target.value)}
                  rows={3}
                  placeholder="Bonus structure, tax bracket, other income..."
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                />
              </label>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
              >
                Save salary
              </button>
            </form>
          )}

          {tab === "cards" && (
            <div className="space-y-6">
              <p className="text-sm text-[var(--muted)]">
                Track credit card balances, limits, minimum due, and record
                payments when you pay them off.
              </p>
              <form
                onSubmit={saveItem}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"
              >
                <h2 className="mb-4 font-medium">
                  {isEditing ? "Edit credit card" : "Add credit card"}
                </h2>
                {isEditing && (
                  <p className="mb-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200">
                    Updating{" "}
                    <span className="font-medium text-white">{itemForm.name}</span>
                  </p>
                )}
                <div className="mb-3 grid gap-3 sm:grid-cols-2">
                  <label className="block text-sm sm:col-span-2">
                    <span className="mb-1 block text-[var(--muted)]">Name</span>
                    <input
                      value={itemForm.name}
                      onChange={(e) =>
                        setItemForm({ ...itemForm, name: e.target.value })
                      }
                      placeholder="e.g. HDFC Regalia, Amex, ICICI Amazon Pay"
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                    />
                  </label>
                  <label className="block text-sm">
                    <span className="mb-1 block text-[var(--muted)]">
                      Outstanding balance
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={itemForm.amount || ""}
                      onChange={(e) =>
                        setItemForm({
                          ...itemForm,
                          amount: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                    />
                  </label>
                  <label className="block text-sm">
                    <span className="mb-1 block text-[var(--muted)]">
                      Credit limit
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={itemForm.creditLimit ?? ""}
                      onChange={(e) =>
                        setItemForm({
                          ...itemForm,
                          creditLimit: Number(e.target.value) || undefined,
                        })
                      }
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                    />
                  </label>
                  <label className="block text-sm">
                    <span className="mb-1 block text-[var(--muted)]">
                      Minimum due / monthly payment
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={itemForm.monthlyPayment ?? ""}
                      onChange={(e) =>
                        setItemForm({
                          ...itemForm,
                          monthlyPayment: Number(e.target.value) || undefined,
                        })
                      }
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                    />
                  </label>
                  <label className="block text-sm">
                    <span className="mb-1 block text-[var(--muted)]">
                      Interest rate % APR (optional)
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="any"
                      inputMode="decimal"
                      value={itemForm.interestRate ?? ""}
                      onChange={(e) =>
                        setItemForm({
                          ...itemForm,
                          interestRate: parseOptionalRate(e.target.value),
                        })
                      }
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                    />
                  </label>
                  <label className="block text-sm sm:col-span-2">
                    <span className="mb-1 block text-[var(--muted)]">Notes</span>
                    <input
                      value={itemForm.notes ?? ""}
                      onChange={(e) =>
                        setItemForm({ ...itemForm, notes: e.target.value })
                      }
                      placeholder="Billing cycle, due date, last 4 digits..."
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                    />
                  </label>
                </div>
                <FormActionBar
                  saving={saving}
                  disabled={!itemForm.name.trim()}
                  submitLabel={isEditing ? "Save changes" : "Add credit card"}
                  isEditing={isEditing}
                  onCancel={cancelEdit}
                />
              </form>

              {overview && (
                <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4 text-sm">
                  <p className="text-[var(--muted)]">Total credit card debt</p>
                  <p className="mt-1 text-lg font-semibold text-amber-300">
                    {formatMoney(
                      overview.profile.currency,
                      overview.summary.totalCreditCardDebt
                    )}
                  </p>
                  <p className="mt-2 text-[var(--muted)]">
                    Minimum due this month:{" "}
                    <span className="text-white">
                      {formatMoney(
                        overview.profile.currency,
                        overview.summary.totalMonthlyCreditCardPayments
                      )}
                    </span>
                  </p>
                </div>
              )}

              <ItemList
                items={creditCards}
                currency={overview?.profile.currency ?? "INR"}
                showPayments
                savingPaymentId={savingPaymentId}
                editingItemId={editingItemId}
                onRecordPayment={recordPayment}
                onEdit={startEditItem}
                onDelete={deleteItem}
              />
            </div>
          )}

          {tab === "monthly" && (
            <div className="space-y-6">
              <p className="text-sm text-[var(--muted)]">
                Fixed monthly payments like rent, maintenance, WiFi, electricity,
                and other bills you must pay every month.
              </p>
              <form
                onSubmit={saveItem}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"
              >
                <h2 className="mb-4 font-medium">
                  {isEditing ? "Edit monthly payment" : "Add monthly payment"}
                </h2>
                {isEditing && (
                  <p className="mb-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200">
                    Updating{" "}
                    <span className="font-medium text-white">{itemForm.name}</span>
                  </p>
                )}
                <div className="mb-3 grid gap-3 sm:grid-cols-2">
                  <label className="block text-sm sm:col-span-2">
                    <span className="mb-1 block text-[var(--muted)]">Name</span>
                    <input
                      value={itemForm.name}
                      onChange={(e) =>
                        setItemForm({ ...itemForm, name: e.target.value })
                      }
                      placeholder="e.g. Home rent, WiFi, Electricity, Maintenance"
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                    />
                  </label>
                  <label className="block text-sm">
                    <span className="mb-1 block text-[var(--muted)]">
                      Monthly amount
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={itemForm.amount || ""}
                      onChange={(e) =>
                        setItemForm({
                          ...itemForm,
                          amount: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                    />
                  </label>
                  <label className="block text-sm sm:col-span-2">
                    <span className="mb-1 block text-[var(--muted)]">Notes</span>
                    <input
                      value={itemForm.notes ?? ""}
                      onChange={(e) =>
                        setItemForm({ ...itemForm, notes: e.target.value })
                      }
                      placeholder="Due date, account number, provider..."
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                    />
                  </label>
                </div>
                <FormActionBar
                  saving={saving}
                  disabled={!itemForm.name.trim()}
                  submitLabel={
                    isEditing ? "Save changes" : "Add monthly payment"
                  }
                  isEditing={isEditing}
                  onCancel={cancelEdit}
                />
              </form>

              {overview && (
                <div className="rounded-xl border border-violet-500/20 bg-violet-500/5 p-4 text-sm">
                  <p className="text-[var(--muted)]">Total monthly must-pay</p>
                  <p className="mt-1 text-lg font-semibold text-violet-300">
                    {formatMoney(
                      overview.profile.currency,
                      overview.summary.totalMonthlyExpenses
                    )}
                  </p>
                </div>
              )}

              <ItemList
                items={monthlyExpenses}
                currency={overview?.profile.currency ?? "INR"}
                editingItemId={editingItemId}
                onEdit={startEditItem}
                onDelete={deleteItem}
              />
            </div>
          )}

          {tab === "debts" && (
            <div className="mb-4 flex rounded-lg border border-[var(--border)] bg-[var(--surface)] p-1">
              {(
                [
                  ["bank_emi", "Bank EMIs"],
                  ["personal", "Personal loans"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setDebtSubTab(key)}
                  className={`flex-1 rounded-md py-2 text-sm font-medium transition-colors ${
                    debtSubTab === key
                      ? "bg-red-600/80 text-white"
                      : "text-[var(--muted)] hover:text-white"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {tab === "investments" && (
            <div className="mb-4 flex rounded-lg border border-[var(--border)] bg-[var(--surface)] p-1">
              {(
                [
                  ["insurance", "Insurance"],
                  ["sip", "SIPs & Stocks"],
                  ["other", "Other"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setInvestmentSubTab(key)}
                  className={`flex-1 rounded-md py-2 text-sm font-medium transition-colors ${
                    investmentSubTab === key
                      ? "bg-emerald-600/80 text-white"
                      : "text-[var(--muted)] hover:text-white"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {(tab === "debts" || tab === "investments") && (
            <div className="space-y-6">
              <form
                onSubmit={saveItem}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"
              >
                <h2 className="mb-4 font-medium">
                  {isEditing ? "Edit" : "Add"}{" "}
                  {tab === "debts"
                    ? debtSubTab === "bank_emi"
                      ? "bank EMI"
                      : "personal loan"
                    : investmentSubTab === "insurance"
                      ? "insurance"
                      : investmentSubTab === "sip"
                        ? "SIP / stock"
                        : "investment"}
                </h2>
                {isEditing && (
                  <p className="mb-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200">
                    Updating{" "}
                    <span className="font-medium text-white">{itemForm.name}</span>
                  </p>
                )}
                <div className="mb-3 grid gap-3 sm:grid-cols-2">
                  <label className="block text-sm sm:col-span-2">
                    <span className="mb-1 block text-[var(--muted)]">Name</span>
                    <input
                      value={itemForm.name}
                      onChange={(e) =>
                        setItemForm({ ...itemForm, name: e.target.value })
                      }
                      placeholder={
                        tab === "debts"
                          ? debtSubTab === "bank_emi"
                            ? "e.g. Car loan, Gold loan, Home loan"
                            : "e.g. Loan from friend, family, relative"
                          : investmentSubTab === "insurance"
                            ? "e.g. Term life, Health insurance, ULIP"
                            : investmentSubTab === "sip"
                              ? "e.g. Nifty 50 SIP, Stock SIP, Index fund"
                              : "e.g. PPF, FD, Gold, Real estate"
                      }
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                    />
                  </label>
                  <label className="block text-sm">
                    <span className="mb-1 block text-[var(--muted)]">
                      {tab === "debts"
                        ? "Outstanding balance"
                        : investmentSubTab === "insurance"
                          ? "Sum assured / policy value"
                          : investmentSubTab === "sip"
                            ? "Current portfolio value"
                            : "Current value"}
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={itemForm.amount || ""}
                      onChange={(e) =>
                        setItemForm({
                          ...itemForm,
                          amount: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                    />
                  </label>
                  {!(tab === "debts" && debtSubTab === "personal") && (
                    <label className="block text-sm">
                      <span className="mb-1 block text-[var(--muted)]">
                        {tab === "debts"
                          ? "Interest rate (% APR)"
                          : investmentSubTab === "insurance"
                            ? "Expected return (%)"
                            : "Expected return (%)"}
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="any"
                        inputMode="decimal"
                        value={
                          tab === "debts"
                            ? itemForm.interestRate ?? ""
                            : itemForm.expectedReturn ?? ""
                        }
                        onChange={(e) =>
                          setItemForm({
                            ...itemForm,
                            ...(tab === "debts"
                              ? {
                                  interestRate: parseOptionalRate(e.target.value),
                                }
                              : {
                                  expectedReturn: parseOptionalRate(e.target.value),
                                }),
                          })
                        }
                        className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                      />
                    </label>
                  )}
                  {(tab === "debts" ||
                    (tab === "investments" &&
                      (investmentSubTab === "insurance" ||
                        investmentSubTab === "sip"))) && (
                    <label className="block text-sm">
                      <span className="mb-1 block text-[var(--muted)]">
                        {tab === "debts"
                          ? debtSubTab === "bank_emi"
                            ? "Monthly EMI"
                            : "Monthly repayment (optional)"
                          : investmentSubTab === "sip"
                            ? "Monthly investment (SIP)"
                            : "Monthly premium"}
                      </span>
                      <input
                        type="number"
                        min={0}
                        value={itemForm.monthlyPayment ?? ""}
                        onChange={(e) =>
                          setItemForm({
                            ...itemForm,
                            monthlyPayment: Number(e.target.value) || undefined,
                          })
                        }
                        className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                      />
                    </label>
                  )}
                  {tab === "debts" && debtSubTab === "bank_emi" && (
                    <>
                      <label className="block text-sm">
                        <span className="mb-1 block text-[var(--muted)]">
                          Start date
                        </span>
                        <input
                          type="date"
                          value={itemForm.startDate ?? ""}
                          onChange={(e) =>
                            setItemForm({
                              ...itemForm,
                              startDate: e.target.value || undefined,
                            })
                          }
                          className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                        />
                      </label>
                      <label className="block text-sm">
                        <span className="mb-1 block text-[var(--muted)]">
                          End date
                        </span>
                        <input
                          type="date"
                          value={itemForm.endDate ?? ""}
                          onChange={(e) =>
                            setItemForm({
                              ...itemForm,
                              endDate: e.target.value || undefined,
                            })
                          }
                          className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                        />
                      </label>
                    </>
                  )}
                  <label className="block text-sm sm:col-span-2">
                    <span className="mb-1 block text-[var(--muted)]">Notes</span>
                    <input
                      value={itemForm.notes ?? ""}
                      onChange={(e) =>
                        setItemForm({ ...itemForm, notes: e.target.value })
                      }
                      placeholder={
                        tab === "debts" && debtSubTab === "personal"
                          ? "Who lent, repayment terms..."
                          : investmentSubTab === "insurance"
                            ? "Policy number, maturity date, nominee..."
                            : investmentSubTab === "sip"
                              ? "Broker, fund name, start date..."
                              : undefined
                      }
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                    />
                  </label>
                </div>
                <FormActionBar
                  saving={saving}
                  disabled={!itemForm.name.trim()}
                  submitLabel={
                    isEditing
                      ? "Save changes"
                      : `Add ${
                          tab === "debts"
                            ? debtSubTab === "bank_emi"
                              ? "bank EMI"
                              : "personal loan"
                            : investmentSubTab === "insurance"
                              ? "insurance"
                              : investmentSubTab === "sip"
                                ? "SIP / stock"
                                : "investment"
                        }`
                  }
                  isEditing={isEditing}
                  onCancel={cancelEdit}
                />
              </form>

              <ItemList
                items={
                  tab === "debts"
                    ? debtSubTab === "bank_emi"
                      ? bankEmiDebts
                      : personalDebts
                    : investmentSubTab === "insurance"
                      ? insurance
                      : investmentSubTab === "sip"
                        ? sipInvestments
                        : otherInvestments
                }
                currency={overview?.profile.currency ?? "INR"}
                showPayments={tab === "debts"}
                savingPaymentId={savingPaymentId}
                editingItemId={editingItemId}
                onRecordPayment={recordPayment}
                onEdit={startEditItem}
                onDelete={deleteItem}
              />
            </div>
          )}

          {tab === "reports" && (
            <ReportsTab
              reports={reports}
              loading={reportsLoading}
              selectedReport={selectedReport}
              selectedReportId={selectedReportId}
              currency={overview?.profile.currency ?? "INR"}
              onOpen={openReport}
              onDelete={deleteReport}
              onGoalsChanged={() => setGoalsRefreshKey((k) => k + 1)}
              onVersionsChanged={loadReports}
            />
          )}

          {tab === "goals" && (
            <FinanceGoalsPanel
              currency={overview?.profile.currency ?? "INR"}
              sourceReportId={selectedReportId}
              refreshKey={goalsRefreshKey}
            />
          )}
        </>
      )}

      {tab !== "reports" && (
        <FinanceAdvicePanel
          currency={overview?.profile.currency ?? "INR"}
          defaultOpen={coachOpen}
          onGoalsChanged={() => setGoalsRefreshKey((k) => k + 1)}
          onDataChanged={load}
        />
      )}
    </div>
  );
}

function ReportsTab({
  reports,
  loading,
  selectedReport,
  selectedReportId,
  currency,
  onOpen,
  onDelete,
  onGoalsChanged,
  onVersionsChanged,
}: {
  reports: FinanceAnalysisReportSummary[];
  loading: boolean;
  selectedReport?: FinanceAnalysisReport;
  selectedReportId?: string;
  currency: string;
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
  onGoalsChanged: () => void;
  onVersionsChanged: () => void;
}) {
  if (loading) {
    return <p className="text-[var(--muted)]">Loading reports...</p>;
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
      <div className="space-y-3">
        <h2 className="font-medium">Saved reports</h2>
        {reports.length === 0 ? (
          <p className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center text-sm text-[var(--muted)]">
            No reports yet. Tap Analyze &amp; Suggest to generate your first
            financial plan.
          </p>
        ) : (
          reports.map((report) => (
            <div
              key={report.id}
              role="button"
              tabIndex={0}
              onClick={() => onOpen(report.latestVersionId ?? report.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ")
                  onOpen(report.latestVersionId ?? report.id);
              }}
              className={`w-full cursor-pointer rounded-xl border p-4 text-left transition-colors ${
                selectedReport?.rootReportId === (report.rootReportId ?? report.id) ||
                selectedReportId === report.id ||
                selectedReportId === report.latestVersionId
                  ? "border-emerald-500/50 bg-emerald-500/10"
                  : "border-[var(--border)] bg-[var(--surface)] hover:border-emerald-500/30"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium">
                    {formatReportDate(report.createdAt)}
                  </p>
                  {report.healthScore != null && (
                    <p className="mt-1 text-xs text-emerald-300">
                      Health score: {report.healthScore}/100
                      {(report.versionCount ?? 1) > 1
                        ? ` · v${report.version} of ${report.versionCount}`
                        : ""}
                    </p>
                  )}
                  {(report.versionCount ?? 1) > 1 && report.healthScore == null && (
                    <p className="mt-1 text-xs text-emerald-300/80">
                      v{report.version} of {report.versionCount} versions
                    </p>
                  )}
                  <p className="mt-2 line-clamp-2 text-xs text-[var(--muted)]">
                    {report.summary ?? report.messagePreview}
                  </p>
                  {(report.chatMessageCount ?? 0) > 0 && (
                    <p className="mt-2 text-xs text-emerald-300/80">
                      {report.chatMessageCount} chat message
                      {report.chatMessageCount === 1 ? "" : "s"}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete(report.id);
                  }}
                  className="shrink-0 text-xs text-red-300 hover:text-red-200"
                >
                  Delete
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <div>
        <h2 className="mb-3 font-medium">Report &amp; chat</h2>
        {!selectedReportId ? (
          <p className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center text-sm text-[var(--muted)]">
            Select a report to view plans, chat, and save new versions from your
            discussion.
          </p>
        ) : !selectedReport ? (
          <p className="text-[var(--muted)]">Loading report...</p>
        ) : (
          <FinanceAdvicePanel
            key={selectedReport.rootReportId ?? selectedReport.id}
            embedded
            integratedReportChat
            reportId={selectedReport.rootReportId ?? selectedReport.id}
            currency={currency}
            defaultOpen
            onGoalsChanged={onGoalsChanged}
            onVersionsChanged={onVersionsChanged}
          />
        )}
      </div>
    </div>
  );
}

function OverviewTab({
  summary,
  bankEmiDebts,
  personalDebts,
  creditCards,
  monthlyExpenses,
  insurance,
  sipInvestments,
  otherInvestments,
}: {
  summary: FinanceOverview;
  bankEmiDebts: FinanceItem[];
  personalDebts: FinanceItem[];
  creditCards: FinanceItem[];
  monthlyExpenses: FinanceItem[];
  insurance: FinanceItem[];
  sipInvestments: FinanceItem[];
  otherInvestments: FinanceItem[];
}) {
  const { profile, summary: stats } = summary;
  const cards = [
    {
      label: "Monthly salary",
      value: formatMoney(profile.currency, stats.monthlySalary),
      tone: "text-white",
    },
    {
      label: "Monthly must-pay",
      value: formatMoney(profile.currency, stats.totalMonthlyExpenses),
      tone: "text-violet-300",
    },
    {
      label: "Total monthly outflow",
      value: formatMoney(profile.currency, stats.totalMonthlyOutflow),
      tone: "text-orange-300",
    },
    {
      label: "Bank EMIs",
      value: formatMoney(profile.currency, stats.totalBankEmiDebt),
      tone: "text-red-300",
    },
    {
      label: "Personal loans",
      value: formatMoney(profile.currency, stats.totalPersonalDebt),
      tone: "text-orange-300",
    },
    {
      label: "Credit cards",
      value: formatMoney(profile.currency, stats.totalCreditCardDebt),
      tone: "text-amber-300",
    },
    {
      label: "Card min due / mo",
      value: formatMoney(
        profile.currency,
        stats.totalMonthlyCreditCardPayments
      ),
      tone: "text-amber-300",
    },
    {
      label: "Insurance",
      value: formatMoney(profile.currency, stats.totalInsurance),
      tone: "text-sky-300",
    },
    {
      label: "SIPs & stocks",
      value: formatMoney(profile.currency, stats.totalSipInvestments),
      tone: "text-teal-300",
    },
    {
      label: "Monthly SIP investment",
      value: formatMoney(profile.currency, stats.totalMonthlySipInvestments),
      tone: "text-teal-300",
    },
    {
      label: "Other investments",
      value: formatMoney(profile.currency, stats.totalOtherInvestments),
      tone: "text-emerald-300",
    },
    {
      label: "Total investments",
      value: formatMoney(profile.currency, stats.totalInvestments),
      tone: "text-emerald-300",
    },
    {
      label: "Net worth",
      value: formatMoney(profile.currency, stats.netWorth),
      tone: stats.netWorth >= 0 ? "text-emerald-300" : "text-red-300",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"
          >
            <p className="text-xs text-[var(--muted)]">{card.label}</p>
            <p className={`mt-1 text-lg font-semibold ${card.tone}`}>
              {card.value}
            </p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <MiniList
          title="Monthly must-pay"
          empty="No monthly bills recorded"
          items={monthlyExpenses.map((e) => ({
            name: e.name,
            detail: `${formatMoney(profile.currency, e.amount)}/mo`,
          }))}
        />
        <MiniList
          title="Bank EMIs"
          empty="No bank EMIs recorded"
          items={bankEmiDebts.map((d) => ({
            name: d.name,
            detail: formatMoney(profile.currency, d.amount),
          }))}
        />
        <MiniList
          title="Personal loans"
          empty="No personal loans recorded"
          items={personalDebts.map((d) => ({
            name: d.name,
            detail: formatMoney(profile.currency, d.amount),
          }))}
        />
        <MiniList
          title="Credit cards"
          empty="No credit cards recorded"
          items={creditCards.map((c) => ({
            name: c.name,
            detail:
              formatMoney(profile.currency, c.amount) +
              (c.monthlyPayment != null
                ? ` · Due ${formatMoney(profile.currency, c.monthlyPayment)}/mo`
                : ""),
          }))}
        />
        <MiniList
          title="Insurance"
          empty="No insurance recorded"
          items={insurance.map((i) => ({
            name: i.name,
            detail: formatMoney(profile.currency, i.amount),
          }))}
        />
        <MiniList
          title="SIPs & stocks"
          empty="No SIPs or stocks recorded"
          items={sipInvestments.map((i) => ({
            name: i.name,
            detail:
              formatMoney(profile.currency, i.amount) +
              (i.monthlyPayment != null
                ? ` · SIP ${formatMoney(profile.currency, i.monthlyPayment)}/mo`
                : ""),
          }))}
        />
        <MiniList
          title="Other investments"
          empty="No other investments recorded"
          items={otherInvestments.map((i) => ({
            name: i.name,
            detail: formatMoney(profile.currency, i.amount),
          }))}
        />
      </div>

      {stats.monthlySalary > 0 && (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 text-sm text-[var(--muted)]">
          <p>
            Fixed monthly costs (EMIs + cards + rent/bills) are{" "}
            <span className="text-white">
              {(stats.fixedCostToIncomeRatio * 100).toFixed(1)}%
            </span>{" "}
            of your monthly income.
          </p>
          <p className="mt-1">
            Debt EMIs alone are{" "}
            <span className="text-white">
              {(stats.debtToIncomeRatio * 100).toFixed(1)}%
            </span>{" "}
            of your monthly income.
          </p>
          <p className="mt-1">
            Investments equal{" "}
            <span className="text-white">
              {(stats.investmentToIncomeRatio * 100).toFixed(1)}%
            </span>{" "}
            of one year&apos;s salary.
          </p>
        </div>
      )}
    </div>
  );
}

function FormActionBar({
  saving,
  disabled,
  submitLabel,
  isEditing,
  onCancel,
}: {
  saving: boolean;
  disabled: boolean;
  submitLabel: string;
  isEditing: boolean;
  onCancel: () => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="submit"
        disabled={disabled || saving}
        className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
      >
        {saving ? "Saving..." : submitLabel}
      </button>
      {isEditing && (
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm text-[var(--muted)] hover:text-white"
        >
          Cancel
        </button>
      )}
    </div>
  );
}

function MiniList({
  title,
  empty,
  items,
}: {
  title: string;
  empty: string;
  items: { name: string; detail: string }[];
}) {
  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <h3 className="mb-3 font-medium">{title}</h3>
      {items.length === 0 ? (
        <p className="text-sm text-[var(--muted)]">{empty}</p>
      ) : (
        <ul className="space-y-2">
          {items.map((item, i) => (
            <li
              key={i}
              className="flex items-center justify-between text-sm"
            >
              <span>{item.name}</span>
              <span className="text-[var(--muted)]">{item.detail}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ItemList({
  items,
  currency,
  showPayments = false,
  savingPaymentId,
  editingItemId,
  onRecordPayment,
  onEdit,
  onDelete,
}: {
  items: FinanceItem[];
  currency: string;
  showPayments?: boolean;
  savingPaymentId?: string;
  editingItemId?: string;
  onRecordPayment?: (id: string, input: RecordDebtPaymentInput) => void;
  onEdit: (item: FinanceItem) => void;
  onDelete: (id: string) => void;
}) {
  const [expandedId, setExpandedId] = useState<string>();
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentNote, setPaymentNote] = useState("");
  const [paymentDate, setPaymentDate] = useState("");

  if (items.length === 0) {
    return (
      <p className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center text-sm text-[var(--muted)]">
        Nothing here yet.
      </p>
    );
  }

  function resetPaymentForm() {
    setPaymentAmount("");
    setPaymentNote("");
    setPaymentDate("");
  }

  function toggleExpanded(id: string) {
    if (expandedId === id) {
      setExpandedId(undefined);
      resetPaymentForm();
      return;
    }
    setExpandedId(id);
    resetPaymentForm();
  }

  return (
    <div className="space-y-3">
      {items.map((item) => {
        const isDebt = item.type === "debt";
        const isCreditCard = item.type === "credit_card";
        const isPayable = isDebt || isCreditCard;
        const isMonthlyExpense = item.type === "monthly_expense";
        const isExpanded = expandedId === item.id;
        const isSavingPayment = savingPaymentId === item.id;
        const canRecordPayment =
          isPayable &&
          item.paymentStatus !== "fully_paid" &&
          item.amount > 0 &&
          onRecordPayment;

        return (
          <div
            key={item.id}
            className={`rounded-xl border bg-[var(--surface)] p-4 ${
              editingItemId === item.id
                ? "border-emerald-500/50"
                : "border-[var(--border)]"
            } ${
              showPayments && isPayable ? "cursor-pointer" : ""
            } ${isExpanded ? "border-emerald-500/30" : ""}`}
            onClick={
              showPayments && isPayable ? () => toggleExpanded(item.id) : undefined
            }
            onKeyDown={
              showPayments && isPayable
                ? (e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      toggleExpanded(item.id);
                    }
                  }
                : undefined
            }
            role={showPayments && isPayable ? "button" : undefined}
            tabIndex={showPayments && isPayable ? 0 : undefined}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-medium">{item.name}</h3>
                  {isPayable && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs ${paymentStatusTone(item.paymentStatus)}`}
                    >
                      {paymentStatusLabel(item.paymentStatus)}
                    </span>
                  )}
                  {showPayments && isPayable && (
                    <span className="text-xs text-[var(--muted)]">
                      {isExpanded ? "▾" : "▸"} Payments
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  {isPayable ? (
                    <>
                      Outstanding {formatMoney(currency, item.amount)}
                      {item.initialAmount != null &&
                        item.initialAmount !== item.amount &&
                        ` · Paid ${formatMoney(currency, item.amountPaid ?? 0)} of ${formatMoney(currency, item.initialAmount)}`}
                    </>
                  ) : isMonthlyExpense ? (
                    `${formatMoney(currency, item.amount)}/month`
                  ) : (
                    formatMoney(currency, item.amount)
                  )}
                  {isCreditCard && item.creditLimit != null &&
                    ` · Limit ${formatMoney(currency, item.creditLimit)}`}
                  {isCreditCard &&
                    item.creditLimit != null &&
                    item.creditLimit > 0 &&
                    ` · ${((item.amount / item.creditLimit) * 100).toFixed(0)}% used`}
                  {(isDebt || isCreditCard) && item.interestRate != null &&
                    ` · ${item.interestRate}% APR`}
                  {isDebt && item.monthlyPayment != null &&
                    (item.debtCategory === "personal"
                      ? ` · Repay ${formatMoney(currency, item.monthlyPayment)}/mo`
                      : ` · EMI ${formatMoney(currency, item.monthlyPayment)}`)}
                  {isCreditCard && item.monthlyPayment != null &&
                    ` · Min due ${formatMoney(currency, item.monthlyPayment)}/mo`}
                  {item.type === "debt" &&
                    item.debtCategory === "bank_emi" &&
                    (item.startDate || item.endDate) &&
                    ` · ${item.startDate ?? "?"} → ${item.endDate ?? "?"}`}
                  {item.type === "debt" && item.debtCategory === "personal" &&
                    " · Personal loan"}
                  {item.type === "investment" && item.investmentCategory === "insurance" &&
                    item.monthlyPayment != null &&
                    ` · Premium ${formatMoney(currency, item.monthlyPayment)}/mo`}
                  {item.type === "investment" && item.investmentCategory === "sip" &&
                    item.monthlyPayment != null &&
                    ` · SIP ${formatMoney(currency, item.monthlyPayment)}/mo`}
                  {item.type === "investment" && item.expectedReturn != null &&
                    ` · ${item.expectedReturn}% expected`}
                  {item.type === "investment" && item.investmentCategory === "insurance" &&
                    " · Insurance"}
                </p>
                {item.notes && (
                  <p className="mt-2 text-sm text-[var(--muted)]">{item.notes}</p>
                )}
              </div>
              <div className="flex shrink-0 flex-col items-end gap-2">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onEdit(item);
                  }}
                  className="text-xs text-emerald-300 hover:text-emerald-200"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete(item.id);
                  }}
                  className="text-xs text-red-300 hover:text-red-200"
                >
                  Remove
                </button>
              </div>
            </div>

            {showPayments && isPayable && isExpanded && (
              <div
                className="mt-4 space-y-4 border-t border-[var(--border)] pt-4"
                onClick={(e) => e.stopPropagation()}
              >
                {canRecordPayment && (
                  <div className="space-y-3">
                    <p className="text-sm font-medium">Record payment</p>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="block text-sm">
                        <span className="mb-1 block text-[var(--muted)]">
                          Partial amount
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={item.amount}
                          value={paymentAmount}
                          onChange={(e) => setPaymentAmount(e.target.value)}
                          placeholder={`Up to ${item.amount}`}
                          className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                        />
                      </label>
                      <label className="block text-sm">
                        <span className="mb-1 block text-[var(--muted)]">
                          Payment date
                        </span>
                        <input
                          type="date"
                          value={paymentDate}
                          onChange={(e) => setPaymentDate(e.target.value)}
                          className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                        />
                      </label>
                      <label className="block text-sm sm:col-span-2">
                        <span className="mb-1 block text-[var(--muted)]">Note</span>
                        <input
                          value={paymentNote}
                          onChange={(e) => setPaymentNote(e.target.value)}
                          placeholder="e.g. Paid to friend, last EMI..."
                          className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                        />
                      </label>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={isSavingPayment || !paymentAmount.trim()}
                        onClick={() =>
                          onRecordPayment?.(item.id, {
                            kind: "partial",
                            amount: Number(paymentAmount) || 0,
                            note: paymentNote.trim() || undefined,
                            paidAt: paymentDate || undefined,
                          })
                        }
                        className="rounded-lg bg-amber-600 px-3 py-2 text-xs font-medium text-white disabled:opacity-50"
                      >
                        {isSavingPayment ? "Saving..." : "Record partial payment"}
                      </button>
                      <button
                        type="button"
                        disabled={isSavingPayment}
                        onClick={() =>
                          onRecordPayment?.(item.id, {
                            kind: "full",
                            note: paymentNote.trim() || undefined,
                            paidAt: paymentDate || undefined,
                          })
                        }
                        className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white disabled:opacity-50"
                      >
                        {isSavingPayment ? "Saving..." : "Mark fully paid"}
                      </button>
                    </div>
                  </div>
                )}

                <div>
                  <p className="mb-2 text-sm font-medium">Payment history</p>
                  {item.payments?.length ? (
                    <ul className="space-y-2">
                      {item.payments.map((payment) => (
                        <li
                          key={payment.id}
                          className="rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-medium">
                              {formatMoney(currency, payment.amount)}
                            </span>
                            <span className="text-xs text-[var(--muted)]">
                              {payment.kind === "full"
                                ? "Fully paid"
                                : "Partial payment"}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-[var(--muted)]">
                            {formatReportDate(payment.paidAt)}
                          </p>
                          {payment.note && (
                            <p className="mt-1 text-xs text-[var(--muted)]">
                              {payment.note}
                            </p>
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-[var(--muted)]">
                      No payments recorded yet.
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
