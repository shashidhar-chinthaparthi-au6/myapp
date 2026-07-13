"use client";

import { DietChatPanel } from "@/components/diet-chat-panel";
import { DietIntakeHistory } from "@/components/diet-intake-history";
import { RequireAuth } from "@/components/require-auth";
import { UsageLimitModal } from "@/components/usage-limit-modal";
import { createApiClient, isUsageLimitError } from "@myapp/shared";
import type {
  CreateDietFoodInput,
  CreateDietMealLogInput,
  CreateExerciseItemInput,
  CreateExerciseLogInput,
  DietFood,
  DietMealLog,
  DietOverview,
  ExerciseOverview,
  MealType,
  UsageLimitExceededDetails,
} from "@myapp/shared";
import { useCallback, useEffect, useRef, useState } from "react";

const api = createApiClient("");

type MainSection = "diet" | "exercise";
type DietTab = "today" | "foods" | "history";
type ExerciseTab = "overview" | "plan" | "log";

const MEAL_TYPES: MealType[] = ["breakfast", "lunch", "dinner", "snack"];

export default function HealthPage() {
  return (
    <RequireAuth>
      <HealthContent />
    </RequireAuth>
  );
}

function HealthContent() {
  const [section, setSection] = useState<MainSection>("diet");
  const [dietTab, setDietTab] = useState<DietTab>("today");
  const [exerciseTab, setExerciseTab] = useState<ExerciseTab>("overview");
  const [diet, setDiet] = useState<DietOverview>();
  const [exercise, setExercise] = useState<ExerciseOverview>();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string>();
  const [usageLimit, setUsageLimit] = useState<UsageLimitExceededDetails | null>(
    null
  );
  const photoInputRef = useRef<HTMLInputElement>(null);

  const [calorieTarget, setCalorieTarget] = useState("2000");
  const [foodForm, setFoodForm] = useState<CreateDietFoodInput>({
    name: "",
    caloriesPerServing: 0,
    category: "other",
    servingSize: "1 serving",
    unit: "serving",
    notes: "",
  });
  const [mealForm, setMealForm] = useState<CreateDietMealLogInput>({
    name: "",
    mealType: "lunch",
    calories: 0,
    notes: "",
  });
  const [exerciseForm, setExerciseForm] = useState<CreateExerciseItemInput>({
    name: "",
    exerciseType: "cardio",
    durationMinutes: 30,
    frequency: "3x/week",
    notes: "",
  });
  const [logForm, setLogForm] = useState<CreateExerciseLogInput>({
    name: "",
    exerciseType: "cardio",
    durationMinutes: 30,
    caloriesBurned: 0,
    notes: "",
  });

  const loadDiet = useCallback(async () => {
    try {
      const data = await api.getDietOverview();
      setDiet(data);
      setCalorieTarget(String(data.profile.dietDailyCalorieTarget ?? 2000));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load diet");
    }
  }, []);

  const loadExercise = useCallback(async () => {
    try {
      setExercise(await api.getExerciseOverview());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load exercise");
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(undefined);
    await Promise.all([loadDiet(), loadExercise()]);
    setLoading(false);
  }, [loadDiet, loadExercise]);

  useEffect(() => {
    load();
  }, [load]);

  async function saveCalorieTarget() {
    setSaving(true);
    try {
      await api.upsertHealthProfile({
        dietDailyCalorieTarget: Number(calorieTarget) || 2000,
      });
      await loadDiet();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save target");
    } finally {
      setSaving(false);
    }
  }

  async function addFood() {
    if (!foodForm.name.trim() || !foodForm.caloriesPerServing) return;
    setSaving(true);
    try {
      await api.createDietFood(foodForm);
      setFoodForm({
        name: "",
        caloriesPerServing: 0,
        category: "other",
        servingSize: "1 serving",
        unit: "serving",
        notes: "",
      });
      await loadDiet();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to add food");
    } finally {
      setSaving(false);
    }
  }

  async function addMeal() {
    if (!mealForm.name.trim() || !mealForm.calories) return;
    setSaving(true);
    try {
      await api.createDietMealLog(mealForm);
      setMealForm({ name: "", mealType: "lunch", calories: 0, notes: "" });
      await loadDiet();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to log meal");
    } finally {
      setSaving(false);
    }
  }

  async function handleFoodPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanning(true);
    setError(undefined);
    try {
      const { attachment } = await api.uploadChatAttachment(file, "health");
      await api.scanFoodImage({
        attachmentId: attachment.id,
        mealType: mealForm.mealType ?? "snack",
      });
      await loadDiet();
    } catch (err) {
      if (isUsageLimitError(err)) {
        setUsageLimit(err.details);
      } else {
        setError(err instanceof Error ? err.message : "Food scan failed");
      }
    } finally {
      setScanning(false);
      if (photoInputRef.current) photoInputRef.current.value = "";
    }
  }

  async function addExercise() {
    if (!exerciseForm.name.trim()) return;
    setSaving(true);
    try {
      await api.createExerciseItem(exerciseForm);
      setExerciseForm({
        name: "",
        exerciseType: "cardio",
        durationMinutes: 30,
        frequency: "3x/week",
        notes: "",
      });
      await loadExercise();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to add exercise");
    } finally {
      setSaving(false);
    }
  }

  async function addExerciseLog() {
    if (!logForm.name.trim()) return;
    setSaving(true);
    try {
      await api.createExerciseLog(logForm);
      setLogForm({
        name: "",
        exerciseType: "cardio",
        durationMinutes: 30,
        caloriesBurned: 0,
        notes: "",
      });
      await loadExercise();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to log workout");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={`mx-auto max-w-5xl px-6 py-8 ${section === "diet" ? "pb-36" : ""}`}>
      <UsageLimitModal details={usageLimit} onClose={() => setUsageLimit(null)} />

      <div className="mb-6">
        <h1 className="text-2xl font-bold">Health</h1>
        <p className="text-sm text-[var(--muted)]">
          Diet tracking with AI chat and food photos, plus exercise logging.
        </p>
      </div>

      <div className="mb-6 flex gap-2">
        {(["diet", "exercise"] as MainSection[]).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setSection(s)}
            className={`rounded-lg px-5 py-2 text-sm font-medium capitalize ${
              section === s
                ? "bg-sky-600 text-white"
                : "border border-[var(--border)] text-[var(--muted)]"
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      {error && (
        <p className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
          {error}
        </p>
      )}

      {loading ? (
        <p className="text-[var(--muted)]">Loading...</p>
      ) : section === "diet" && diet ? (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["today", "Today"],
                ["foods", "My Foods"],
                ["history", "History"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setDietTab(id)}
                className={`rounded-full px-4 py-1.5 text-sm ${
                  dietTab === id
                    ? "bg-sky-600/80 text-white"
                    : "border border-[var(--border)] text-[var(--muted)]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {diet.profile.dietPlanSummary && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 text-sm">
              <p className="font-medium text-emerald-300">Agreed diet plan</p>
              <p className="mt-1 text-[var(--muted)]">
                {diet.profile.dietPlanSummary}
              </p>
            </div>
          )}

          {dietTab === "today" && (
            <>
              <div className="grid gap-4 md:grid-cols-3">
                <StatCard
                  label="Calories eaten"
                  value={`${diet.daySummary.caloriesConsumed} / ${diet.daySummary.calorieTarget}`}
                />
                <StatCard
                  label="Remaining"
                  value={`${diet.daySummary.caloriesRemaining} kcal`}
                />
                <StatCard
                  label="Meals logged"
                  value={String(diet.daySummary.mealCount)}
                />
              </div>

              <div className="flex flex-wrap items-end gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
                <label className="text-sm">
                  <span className="text-[var(--muted)]">Daily calorie target</span>
                  <input
                    type="number"
                    className="mt-1 block w-32 rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                    value={calorieTarget}
                    onChange={(e) => setCalorieTarget(e.target.value)}
                  />
                </label>
                <button
                  type="button"
                  onClick={saveCalorieTarget}
                  disabled={saving}
                  className="rounded-lg bg-sky-600 px-4 py-2 text-sm text-white disabled:opacity-50"
                >
                  Save target
                </button>
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
                  <h2 className="font-medium">Log a meal manually</h2>
                  <input
                    className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm"
                    placeholder="What did you eat?"
                    value={mealForm.name}
                    onChange={(e) =>
                      setMealForm({ ...mealForm, name: e.target.value })
                    }
                  />
                  <div className="flex gap-2">
                    <select
                      className="rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm"
                      value={mealForm.mealType}
                      onChange={(e) =>
                        setMealForm({
                          ...mealForm,
                          mealType: e.target.value as MealType,
                        })
                      }
                    >
                      {MEAL_TYPES.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm"
                      placeholder="Calories"
                      value={mealForm.calories || ""}
                      onChange={(e) =>
                        setMealForm({
                          ...mealForm,
                          calories: Number(e.target.value) || 0,
                        })
                      }
                    />
                  </div>
                  <button
                    type="button"
                    onClick={addMeal}
                    disabled={saving}
                    className="rounded-lg bg-sky-600 px-4 py-2 text-sm text-white disabled:opacity-50"
                  >
                    Log meal
                  </button>

                  <div className="border-t border-[var(--border)] pt-3">
                    <h3 className="mb-2 text-sm font-medium">Scan food photo</h3>
                    <p className="mb-2 text-xs text-[var(--muted)]">
                      Upload a photo — AI estimates calories and saves to your log.
                    </p>
                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      className="hidden"
                      onChange={handleFoodPhoto}
                    />
                    <button
                      type="button"
                      onClick={() => photoInputRef.current?.click()}
                      disabled={scanning}
                      className="rounded-lg border border-sky-500/40 bg-sky-500/10 px-4 py-2 text-sm text-sky-200 disabled:opacity-50"
                    >
                      {scanning ? "Analyzing photo..." : "📷 Upload food photo"}
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  <h2 className="font-medium">Today&apos;s meals</h2>
                  {diet.meals.length === 0 ? (
                    <p className="text-sm text-[var(--muted)]">
                      No meals logged today yet.
                    </p>
                  ) : (
                    diet.meals.map((meal) => (
                      <MealRow
                        key={meal.id}
                        meal={meal}
                        onDelete={async () => {
                          await api.deleteDietMealLog(meal.id);
                          await loadDiet();
                        }}
                      />
                    ))
                  )}
                </div>
              </div>
            </>
          )}

          {dietTab === "foods" && (
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
                <h2 className="font-medium">Add food you can eat</h2>
                <input
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm"
                  placeholder="Food name"
                  value={foodForm.name}
                  onChange={(e) =>
                    setFoodForm({ ...foodForm, name: e.target.value })
                  }
                />
                <input
                  type="number"
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm"
                  placeholder="Calories per serving"
                  value={foodForm.caloriesPerServing || ""}
                  onChange={(e) =>
                    setFoodForm({
                      ...foodForm,
                      caloriesPerServing: Number(e.target.value) || 0,
                    })
                  }
                />
                <input
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm"
                  placeholder="Serving size (e.g. 1 cup, 2 pieces)"
                  value={foodForm.servingSize}
                  onChange={(e) =>
                    setFoodForm({ ...foodForm, servingSize: e.target.value })
                  }
                />
                <button
                  type="button"
                  onClick={addFood}
                  disabled={saving}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm text-white disabled:opacity-50"
                >
                  Add to My Foods
                </button>
              </div>
              <div className="space-y-2">
                <h2 className="font-medium">My Foods ({diet.foods.length})</h2>
                {diet.foods.length === 0 ? (
                  <p className="text-sm text-[var(--muted)]">
                    Add foods you can eat, or use Diet Chat to suggest and add them.
                  </p>
                ) : (
                  diet.foods.map((food) => (
                    <FoodRow
                      key={food.id}
                      food={food}
                      onDelete={async () => {
                        await api.deleteDietFood(food.id);
                        await loadDiet();
                      }}
                    />
                  ))
                )}
              </div>
            </div>
          )}

          {dietTab === "history" && (
            <DietIntakeHistory onDataChanged={loadDiet} />
          )}

          <DietChatPanel defaultOpen onDataChanged={loadDiet} />
        </div>
      ) : section === "exercise" && exercise ? (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["overview", "Overview"],
                ["plan", "Exercise plan"],
                ["log", "Workout log"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setExerciseTab(id)}
                className={`rounded-full px-4 py-1.5 text-sm ${
                  exerciseTab === id
                    ? "bg-violet-600/80 text-white"
                    : "border border-[var(--border)] text-[var(--muted)]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {exerciseTab === "overview" && (
            <div className="grid gap-4 md:grid-cols-3">
              <StatCard
                label="Minutes this week"
                value={`${exercise.weekSummary.minutesLogged} / ${exercise.weekSummary.weeklyGoalMinutes}`}
              />
              <StatCard
                label="Sessions"
                value={String(exercise.weekSummary.sessionsCount)}
              />
              <StatCard
                label="Calories burned"
                value={String(exercise.weekSummary.caloriesBurned)}
              />
            </div>
          )}

          {exerciseTab === "plan" && (
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
                <h2 className="font-medium">Add exercise</h2>
                <input
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm"
                  placeholder="Exercise name"
                  value={exerciseForm.name}
                  onChange={(e) =>
                    setExerciseForm({ ...exerciseForm, name: e.target.value })
                  }
                />
                <input
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm"
                  placeholder="Frequency (e.g. 3x/week)"
                  value={exerciseForm.frequency}
                  onChange={(e) =>
                    setExerciseForm({ ...exerciseForm, frequency: e.target.value })
                  }
                />
                <button
                  type="button"
                  onClick={addExercise}
                  disabled={saving}
                  className="rounded-lg bg-violet-600 px-4 py-2 text-sm text-white disabled:opacity-50"
                >
                  Add exercise
                </button>
              </div>
              <div className="space-y-2">
                {exercise.exercises.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3"
                  >
                    <div>
                      <p className="font-medium">{item.name}</p>
                      <p className="text-xs text-[var(--muted)]">
                        {item.frequency}
                        {item.durationMinutes
                          ? ` · ${item.durationMinutes} min`
                          : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="text-xs text-red-300"
                      onClick={async () => {
                        await api.deleteExerciseItem(item.id);
                        await loadExercise();
                      }}
                    >
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {exerciseTab === "log" && (
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
                <h2 className="font-medium">Log workout</h2>
                <input
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm"
                  placeholder="Workout name"
                  value={logForm.name}
                  onChange={(e) =>
                    setLogForm({ ...logForm, name: e.target.value })
                  }
                />
                <input
                  type="number"
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm"
                  placeholder="Duration (minutes)"
                  value={logForm.durationMinutes ?? ""}
                  onChange={(e) =>
                    setLogForm({
                      ...logForm,
                      durationMinutes: Number(e.target.value) || undefined,
                    })
                  }
                />
                <button
                  type="button"
                  onClick={addExerciseLog}
                  disabled={saving}
                  className="rounded-lg bg-violet-600 px-4 py-2 text-sm text-white disabled:opacity-50"
                >
                  Log workout
                </button>
              </div>
              <div className="space-y-2">
                {exercise.logs.slice(0, 20).map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-sm"
                  >
                    <div>
                      <p className="font-medium">{log.name}</p>
                      <p className="text-xs text-[var(--muted)]">
                        {new Date(log.loggedAt).toLocaleString()}
                        {log.durationMinutes ? ` · ${log.durationMinutes} min` : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="text-xs text-red-300"
                      onClick={async () => {
                        await api.deleteExerciseLog(log.id);
                        await loadExercise();
                      }}
                    >
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <p className="text-xs text-[var(--muted)]">{label}</p>
      <p className="mt-1 text-xl font-semibold">{value}</p>
    </div>
  );
}

function MealRow({
  meal,
  onDelete,
}: {
  meal: DietMealLog;
  onDelete: () => void;
}) {
  return (
    <div className="flex items-start justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-sm">
      <div>
        <p className="font-medium capitalize">
          {meal.mealType}: {meal.name}
        </p>
        <p className="text-[var(--muted)]">
          {meal.calories} kcal
          {meal.portionDescription ? ` · ${meal.portionDescription}` : ""}
          {meal.source === "image_scan" ? " · from photo" : ""}
        </p>
        <p className="text-xs text-[var(--muted)]">
          {new Date(meal.eatenAt).toLocaleTimeString()}
        </p>
      </div>
      <button type="button" onClick={onDelete} className="text-xs text-red-300">
        Delete
      </button>
    </div>
  );
}

function FoodRow({
  food,
  onDelete,
}: {
  food: DietFood;
  onDelete: () => void;
}) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-sm">
      <div>
        <p className="font-medium">{food.name}</p>
        <p className="text-[var(--muted)]">
          {food.caloriesPerServing} cal / {food.servingSize}
        </p>
      </div>
      <button type="button" onClick={onDelete} className="text-xs text-red-300">
        Delete
      </button>
    </div>
  );
}
