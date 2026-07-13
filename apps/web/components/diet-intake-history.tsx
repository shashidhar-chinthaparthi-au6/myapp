"use client";

import { createApiClient } from "@myapp/shared";
import type { DietDaySummary, DietMealLog, DietOverview } from "@myapp/shared";
import { useCallback, useEffect, useState } from "react";

const api = createApiClient("");

function formatDateLabel(dateStr: string) {
  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  if (dateStr === today) return "Today";
  if (dateStr === yesterday) return "Yesterday";
  const d = new Date(`${dateStr}T12:00:00`);
  return d.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function sourceLabel(source: DietMealLog["source"]) {
  if (source === "image_scan") return "Photo scan";
  if (source === "chat") return "From chat";
  return "Manual";
}

function MealDetailCard({ meal }: { meal: DietMealLog }) {
  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-4 text-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-medium capitalize">
            {meal.mealType}: {meal.name}
          </p>
          <p className="mt-1 text-[var(--muted)]">
            {new Date(meal.eatenAt).toLocaleTimeString(undefined, {
              hour: "numeric",
              minute: "2-digit",
            })}{" "}
            · {sourceLabel(meal.source)}
          </p>
        </div>
        <p className="shrink-0 font-semibold text-sky-300">{meal.calories} kcal</p>
      </div>

      <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
        {meal.portionDescription ? (
          <div>
            <dt className="text-[var(--muted)]">Portion</dt>
            <dd>{meal.portionDescription}</dd>
          </div>
        ) : null}
        {(meal.proteinG ?? 0) > 0 || (meal.carbsG ?? 0) > 0 || (meal.fatG ?? 0) > 0 ? (
          <div>
            <dt className="text-[var(--muted)]">Macros</dt>
            <dd>
              P {meal.proteinG ?? 0}g · C {meal.carbsG ?? 0}g · F {meal.fatG ?? 0}g
            </dd>
          </div>
        ) : null}
        {meal.notes ? (
          <div className="sm:col-span-2">
            <dt className="text-[var(--muted)]">Notes</dt>
            <dd>{meal.notes}</dd>
          </div>
        ) : null}
        {meal.attachmentId ? (
          <div>
            <dt className="text-[var(--muted)]">Photo</dt>
            <dd>Attached (ID {meal.attachmentId.slice(-6)})</dd>
          </div>
        ) : null}
      </dl>
    </div>
  );
}

function DayDetailContent({ overview }: { overview: DietOverview }) {
  const { daySummary, meals } = overview;
  const sortedMeals = [...meals].sort(
    (a, b) => new Date(a.eatenAt).getTime() - new Date(b.eatenAt).getTime()
  );

  const byMealType = MEAL_ORDER.map((type) => ({
    type,
    items: sortedMeals.filter((m) => m.mealType === type),
  })).filter((group) => group.items.length > 0);

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryStat
          label="Calories"
          value={`${daySummary.caloriesConsumed} / ${daySummary.calorieTarget}`}
        />
        <SummaryStat
          label="Remaining"
          value={`${daySummary.caloriesRemaining} kcal`}
        />
        <SummaryStat label="Meals" value={String(daySummary.mealCount)} />
        <SummaryStat
          label="Macros"
          value={`P ${daySummary.proteinG}g · C ${daySummary.carbsG}g · F ${daySummary.fatG}g`}
        />
      </div>

      {sortedMeals.length === 0 ? (
        <p className="text-sm text-[var(--muted)]">No meals logged this day.</p>
      ) : (
        <div className="space-y-5">
          {byMealType.map(({ type, items }) => (
            <section key={type}>
              <h4 className="mb-2 text-sm font-medium capitalize text-sky-300">
                {type} ({items.reduce((s, m) => s + m.calories, 0)} kcal)
              </h4>
              <div className="space-y-2">
                {items.map((meal) => (
                  <MealDetailCard key={meal.id} meal={meal} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

const MEAL_ORDER = ["breakfast", "lunch", "dinner", "snack"] as const;

function SummaryStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
      <p className="text-xs text-[var(--muted)]">{label}</p>
      <p className="mt-1 text-sm font-semibold">{value}</p>
    </div>
  );
}

export function DietDayDetailModal({
  date,
  onClose,
}: {
  date: string;
  onClose: () => void;
}) {
  const [overview, setOverview] = useState<DietOverview>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();

  const load = useCallback(async () => {
    setLoading(true);
    setError(undefined);
    try {
      setOverview(await api.getDietOverview(date));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load day");
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-t-2xl border border-[var(--border)] bg-[var(--background)] shadow-xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 flex items-center justify-between border-b border-[var(--border)] bg-[var(--background)] px-5 py-4">
          <div>
            <h3 className="text-lg font-semibold">{formatDateLabel(date)}</h3>
            <p className="text-xs text-[var(--muted)]">{date}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-sm text-[var(--muted)] hover:text-white"
          >
            Close
          </button>
        </div>

        <div className="p-5">
          {loading ? (
            <p className="text-sm text-[var(--muted)]">Loading full day...</p>
          ) : error ? (
            <p className="text-sm text-red-300">{error}</p>
          ) : overview ? (
            <DayDetailContent overview={overview} />
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function DietIntakeHistory({ onDataChanged }: { onDataChanged?: () => void }) {
  const [days, setDays] = useState<DietDaySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const [selectedDate, setSelectedDate] = useState<string>();

  const load = useCallback(async () => {
    setLoading(true);
    setError(undefined);
    try {
      const history = await api.getDietHistory();
      setDays(history.days);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load history");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return <p className="text-sm text-[var(--muted)]">Loading intake history...</p>;
  }

  if (error) {
    return <p className="text-sm text-red-300">{error}</p>;
  }

  if (days.length === 0) {
    return (
      <p className="text-sm text-[var(--muted)]">
        No meal history yet. Log meals on the Today tab to build your intake history.
      </p>
    );
  }

  return (
    <>
      <div className="space-y-3">
        <p className="text-sm text-[var(--muted)]">
          {days.length} day{days.length === 1 ? "" : "s"} with logged meals. Tap
          &quot;View full day&quot; for complete details.
        </p>

        {days.map((day) => {
          const overTarget = day.caloriesConsumed > day.calorieTarget;
          return (
            <div
              key={day.date}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"
            >
              <div>
                <p className="font-medium">{formatDateLabel(day.date)}</p>
                <p className="text-xs text-[var(--muted)]">{day.date}</p>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  {day.caloriesConsumed} / {day.calorieTarget} kcal ·{" "}
                  {day.mealCount} meal{day.mealCount === 1 ? "" : "s"}
                  {overTarget ? (
                    <span className="text-amber-300">
                      {" "}
                      · {day.caloriesConsumed - day.calorieTarget} over target
                    </span>
                  ) : (
                    <span> · {day.caloriesRemaining} remaining</span>
                  )}
                </p>
                <p className="text-xs text-[var(--muted)]">
                  P {day.proteinG}g · C {day.carbsG}g · F {day.fatG}g
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDate(day.date)}
                className="shrink-0 rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white"
              >
                View full day
              </button>
            </div>
          );
        })}
      </div>

      {selectedDate ? (
        <DietDayDetailModal
          date={selectedDate}
          onClose={() => {
            setSelectedDate(undefined);
            onDataChanged?.();
            load();
          }}
        />
      ) : null}
    </>
  );
}
