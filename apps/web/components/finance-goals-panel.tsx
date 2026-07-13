"use client";

import { createApiClient } from "@myapp/shared";
import type {
  CreateFinanceGoalInput,
  FinanceGoal,
  FinanceGoalCategory,
  FinanceSuggestedGoal,
  RecordFinanceGoalProgressInput,
} from "@myapp/shared";
import { useCallback, useEffect, useState } from "react";

const api = createApiClient("");

const GOAL_CATEGORIES: { value: FinanceGoalCategory; label: string }[] = [
  { value: "emergency_fund", label: "Emergency fund" },
  { value: "savings", label: "Savings" },
  { value: "debt_payoff", label: "Debt payoff" },
  { value: "investment", label: "Investment" },
  { value: "travel", label: "Travel" },
  { value: "purchase", label: "Purchase" },
  { value: "retirement", label: "Retirement" },
  { value: "other", label: "Other" },
];

function formatMoney(currency: string, amount: number) {
  return `${currency} ${amount.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
}

function goalProgressPercent(goal: FinanceGoal) {
  if (!goal.targetAmount || goal.targetAmount <= 0) return 0;
  return Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100));
}

export function FinanceGoalsPanel({
  currency = "INR",
  sourceReportId,
  refreshKey,
}: {
  currency?: string;
  sourceReportId?: string;
  refreshKey?: number;
}) {
  const [goals, setGoals] = useState<FinanceGoal[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();
  const [progressGoalId, setProgressGoalId] = useState<string>();
  const [progressAmount, setProgressAmount] = useState("");
  const [progressNote, setProgressNote] = useState("");
  const [form, setForm] = useState<CreateFinanceGoalInput>({
    title: "",
    description: "",
    category: "savings",
    targetAmount: undefined,
    currentAmount: 0,
    currency,
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.getFinanceGoals();
      setGoals(data);
      setError(undefined);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load goals");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  async function createGoal() {
    if (!form.title.trim()) return;
    setSaving(true);
    setError(undefined);
    try {
      await api.createFinanceGoal({
        title: form.title.trim(),
        description: form.description ?? "",
        category: form.category ?? "other",
        targetAmount: form.targetAmount,
        currentAmount: form.currentAmount ?? 0,
        currency,
        deadline: form.deadline,
        sourceReportId,
      });
      setForm({
        title: "",
        description: "",
        category: "savings",
        targetAmount: undefined,
        currentAmount: 0,
        currency,
      });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save goal");
    } finally {
      setSaving(false);
    }
  }

  async function recordProgress(goalId: string) {
    setSaving(true);
    setError(undefined);
    try {
      const payload: RecordFinanceGoalProgressInput = {
        amount: progressAmount ? Number(progressAmount) : undefined,
        note: progressNote.trim() || undefined,
      };
      await api.recordFinanceGoalProgress(goalId, payload);
      setProgressGoalId(undefined);
      setProgressAmount("");
      setProgressNote("");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update progress");
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(goalId: string, status: FinanceGoal["status"]) {
    setSaving(true);
    try {
      await api.updateFinanceGoal(goalId, { status });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update goal");
    } finally {
      setSaving(false);
    }
  }

  async function deleteGoal(goalId: string) {
    if (!confirm("Delete this goal?")) return;
    try {
      await api.deleteFinanceGoal(goalId);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to delete goal");
    }
  }

  const activeGoals = goals.filter((g) => g.status === "active");
  const otherGoals = goals.filter((g) => g.status !== "active");

  return (
    <div className="space-y-6">
      <p className="text-sm text-[var(--muted)]">
        Set financial goals from your analysis discussion or add them manually.
        Track progress over time.
      </p>

      {error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {error}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          createGoal();
        }}
        className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"
      >
        <h2 className="mb-4 font-medium">Add goal</h2>
        <div className="mb-3 grid gap-3 sm:grid-cols-2">
          <label className="block text-sm sm:col-span-2">
            <span className="mb-1 block text-[var(--muted)]">Goal</span>
            <input
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Emergency fund, Europe trip, Pay off credit card"
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-[var(--muted)]">Category</span>
            <select
              value={form.category ?? "savings"}
              onChange={(e) =>
                setForm({
                  ...form,
                  category: e.target.value as FinanceGoalCategory,
                })
              }
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
            >
              {GOAL_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-[var(--muted)]">Target amount</span>
            <input
              type="number"
              min={0}
              value={form.targetAmount ?? ""}
              onChange={(e) =>
                setForm({
                  ...form,
                  targetAmount: Number(e.target.value) || undefined,
                })
              }
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-[var(--muted)]">Already saved</span>
            <input
              type="number"
              min={0}
              value={form.currentAmount ?? ""}
              onChange={(e) =>
                setForm({
                  ...form,
                  currentAmount: Number(e.target.value) || 0,
                })
              }
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-[var(--muted)]">Deadline</span>
            <input
              type="date"
              value={form.deadline ?? ""}
              onChange={(e) =>
                setForm({ ...form, deadline: e.target.value || undefined })
              }
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
            />
          </label>
          <label className="block text-sm sm:col-span-2">
            <span className="mb-1 block text-[var(--muted)]">Notes</span>
            <input
              value={form.description ?? ""}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              placeholder="Why this goal matters, monthly contribution plan..."
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
            />
          </label>
        </div>
        <button
          type="submit"
          disabled={saving || !form.title.trim()}
          className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          Add goal
        </button>
      </form>

      {loading ? (
        <p className="text-[var(--muted)]">Loading goals...</p>
      ) : (
        <>
          <GoalList
            title="Active goals"
            empty="No active goals yet. Discuss in report chat after an analysis, or add one above."
            goals={activeGoals}
            progressGoalId={progressGoalId}
            progressAmount={progressAmount}
            progressNote={progressNote}
            saving={saving}
            onStartProgress={(id) => {
              setProgressGoalId(id);
              setProgressAmount("");
              setProgressNote("");
            }}
            onProgressAmount={setProgressAmount}
            onProgressNote={setProgressNote}
            onRecordProgress={recordProgress}
            onComplete={(id) => updateStatus(id, "completed")}
            onPause={(id) => updateStatus(id, "paused")}
            onDelete={deleteGoal}
          />
          {otherGoals.length > 0 && (
            <GoalList
              title="Completed / paused"
              empty=""
              goals={otherGoals}
              progressGoalId={progressGoalId}
              progressAmount={progressAmount}
              progressNote={progressNote}
              saving={saving}
              onStartProgress={setProgressGoalId}
              onProgressAmount={setProgressAmount}
              onProgressNote={setProgressNote}
              onRecordProgress={recordProgress}
              onComplete={(id) => updateStatus(id, "completed")}
              onPause={(id) => updateStatus(id, "paused")}
              onDelete={deleteGoal}
            />
          )}
        </>
      )}
    </div>
  );
}

export function SuggestedGoalsBar({
  goals,
  currency,
  sourceReportId,
  onSaved,
}: {
  goals: FinanceSuggestedGoal[];
  currency?: string;
  sourceReportId?: string;
  onSaved?: () => void;
}) {
  const [savingTitle, setSavingTitle] = useState<string>();

  if (!goals.length) return null;

  async function save(goal: FinanceSuggestedGoal) {
    setSavingTitle(goal.title);
    try {
      await api.createFinanceGoal({
        title: goal.title,
        description: goal.description ?? "",
        category: goal.category ?? "other",
        targetAmount: goal.targetAmount,
        currentAmount: 0,
        currency: currency ?? "INR",
        deadline: goal.deadline,
        sourceReportId,
      });
      onSaved?.();
    } finally {
      setSavingTitle(undefined);
    }
  }

  return (
    <div className="mb-3 rounded-lg border border-teal-500/30 bg-teal-500/10 p-3">
      <p className="mb-2 text-xs font-medium text-teal-200">
        Suggested goals — save to track
      </p>
      <div className="space-y-2">
        {goals.map((goal) => (
          <div
            key={goal.title}
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--background)] px-3 py-2 text-sm"
          >
            <div>
              <p className="font-medium">{goal.title}</p>
              <p className="text-xs text-[var(--muted)]">
                {goal.targetAmount != null
                  ? `${currency ?? "INR"} ${goal.targetAmount.toLocaleString()}`
                  : "No target amount"}
                {goal.deadline ? ` · by ${goal.deadline}` : ""}
              </p>
            </div>
            <button
              type="button"
              disabled={savingTitle === goal.title}
              onClick={() => save(goal)}
              className="rounded-md bg-teal-600 px-3 py-1 text-xs font-medium text-white disabled:opacity-50"
            >
              {savingTitle === goal.title ? "Saving..." : "Save goal"}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function GoalList({
  title,
  empty,
  goals,
  progressGoalId,
  progressAmount,
  progressNote,
  saving,
  onStartProgress,
  onProgressAmount,
  onProgressNote,
  onRecordProgress,
  onComplete,
  onPause,
  onDelete,
}: {
  title: string;
  empty: string;
  goals: FinanceGoal[];
  progressGoalId?: string;
  progressAmount: string;
  progressNote: string;
  saving: boolean;
  onStartProgress: (id: string) => void;
  onProgressAmount: (v: string) => void;
  onProgressNote: (v: string) => void;
  onRecordProgress: (id: string) => void;
  onComplete: (id: string) => void;
  onPause: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  if (!goals.length) {
    return empty ? (
      <p className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center text-sm text-[var(--muted)]">
        {empty}
      </p>
    ) : null;
  }

  return (
    <div className="space-y-3">
      <h2 className="font-medium">{title}</h2>
      {goals.map((goal) => {
        const pct = goalProgressPercent(goal);
        return (
          <div
            key={goal.id}
            className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-medium">{goal.title}</h3>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  {formatMoney(goal.currency, goal.currentAmount)}
                  {goal.targetAmount != null
                    ? ` / ${formatMoney(goal.currency, goal.targetAmount)}`
                    : ""}
                  {goal.deadline ? ` · by ${goal.deadline}` : ""}
                  {goal.status !== "active" ? ` · ${goal.status}` : ""}
                </p>
                {goal.description && (
                  <p className="mt-2 text-sm text-[var(--muted)]">
                    {goal.description}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                {goal.status === "active" && (
                  <>
                    <button
                      type="button"
                      onClick={() => onStartProgress(goal.id)}
                      className="text-emerald-300 hover:text-emerald-200"
                    >
                      Update progress
                    </button>
                    <button
                      type="button"
                      onClick={() => onComplete(goal.id)}
                      className="text-sky-300 hover:text-sky-200"
                    >
                      Mark done
                    </button>
                    <button
                      type="button"
                      onClick={() => onPause(goal.id)}
                      className="text-amber-300 hover:text-amber-200"
                    >
                      Pause
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => onDelete(goal.id)}
                  className="text-red-300 hover:text-red-200"
                >
                  Delete
                </button>
              </div>
            </div>
            {goal.targetAmount != null && goal.targetAmount > 0 && (
              <div className="mt-3">
                <div className="h-2 overflow-hidden rounded-full bg-[var(--background)]">
                  <div
                    className="h-full rounded-full bg-emerald-500"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <p className="mt-1 text-xs text-[var(--muted)]">{pct}% complete</p>
              </div>
            )}
            {progressGoalId === goal.id && (
              <div className="mt-4 grid gap-2 border-t border-[var(--border)] pt-4 sm:grid-cols-2">
                <input
                  type="number"
                  min={0}
                  value={progressAmount}
                  onChange={(e) => onProgressAmount(e.target.value)}
                  placeholder="Amount added"
                  className="rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm"
                />
                <input
                  value={progressNote}
                  onChange={(e) => onProgressNote(e.target.value)}
                  placeholder="Note (optional)"
                  className="rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm sm:col-span-2"
                />
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => onRecordProgress(goal.id)}
                  className="rounded-lg bg-emerald-600 px-3 py-2 text-sm text-white disabled:opacity-50"
                >
                  Save progress
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
