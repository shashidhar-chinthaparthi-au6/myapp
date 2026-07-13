import { createApiClient } from "@myapp/shared";
import type { DietDaySummary, DietMealLog, DietOverview } from "@myapp/shared";
import { getApiBaseUrl } from "@/lib/api";
import { colors, spacing } from "@/lib/theme";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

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
    <View style={styles.mealCard}>
      <View style={styles.mealHeader}>
        <View style={{ flex: 1 }}>
          <Text style={styles.mealTitle}>
            {meal.mealType}: {meal.name}
          </Text>
          <Text style={styles.muted}>
            {new Date(meal.eatenAt).toLocaleTimeString(undefined, {
              hour: "numeric",
              minute: "2-digit",
            })}{" "}
            · {sourceLabel(meal.source)}
          </Text>
        </View>
        <Text style={styles.calories}>{meal.calories} kcal</Text>
      </View>
      {meal.portionDescription ? (
        <Text style={styles.detailLine}>Portion: {meal.portionDescription}</Text>
      ) : null}
      {(meal.proteinG ?? 0) > 0 || (meal.carbsG ?? 0) > 0 || (meal.fatG ?? 0) > 0 ? (
        <Text style={styles.detailLine}>
          Macros: P {meal.proteinG ?? 0}g · C {meal.carbsG ?? 0}g · F{" "}
          {meal.fatG ?? 0}g
        </Text>
      ) : null}
      {meal.notes ? (
        <Text style={styles.detailLine}>Notes: {meal.notes}</Text>
      ) : null}
    </View>
  );
}

function DayDetailModal({
  date,
  visible,
  onClose,
}: {
  date: string;
  visible: boolean;
  onClose: () => void;
}) {
  const api = createApiClient(getApiBaseUrl());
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
  }, [api, date]);

  useEffect(() => {
    if (visible) load();
  }, [visible, load]);

  const meals = overview
    ? [...overview.meals].sort(
        (a, b) => new Date(a.eatenAt).getTime() - new Date(b.eatenAt).getTime()
      )
    : [];

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalRoot}>
        <View style={styles.modalHeader}>
          <View>
            <Text style={styles.modalTitle}>{formatDateLabel(date)}</Text>
            <Text style={styles.muted}>{date}</Text>
          </View>
          <Pressable style={styles.closeBtn} onPress={onClose}>
            <Text style={styles.closeBtnText}>Close</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.modalContent}>
          {loading ? (
            <ActivityIndicator color={colors.accent} />
          ) : error ? (
            <Text style={styles.errorText}>{error}</Text>
          ) : overview ? (
            <>
              <View style={styles.summaryGrid}>
                <SummaryStat
                  label="Calories"
                  value={`${overview.daySummary.caloriesConsumed} / ${overview.daySummary.calorieTarget}`}
                />
                <SummaryStat
                  label="Remaining"
                  value={`${overview.daySummary.caloriesRemaining} kcal`}
                />
                <SummaryStat
                  label="Meals"
                  value={String(overview.daySummary.mealCount)}
                />
                <SummaryStat
                  label="Macros"
                  value={`P ${overview.daySummary.proteinG}g · C ${overview.daySummary.carbsG}g · F ${overview.daySummary.fatG}g`}
                />
              </View>

              {meals.length === 0 ? (
                <Text style={styles.muted}>No meals logged this day.</Text>
              ) : (
                meals.map((meal) => <MealDetailCard key={meal.id} meal={meal} />)
              )}
            </>
          ) : null}
        </ScrollView>
      </View>
    </Modal>
  );
}

function SummaryStat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.summaryStat}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={styles.summaryValue}>{value}</Text>
    </View>
  );
}

export function DietIntakeHistory() {
  const api = createApiClient(getApiBaseUrl());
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
  }, [api]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return <ActivityIndicator color={colors.accent} style={{ marginTop: spacing.md }} />;
  }

  if (error) {
    return <Text style={styles.errorText}>{error}</Text>;
  }

  if (days.length === 0) {
    return (
      <Text style={styles.muted}>
        No meal history yet. Log meals on Today to build your intake history.
      </Text>
    );
  }

  return (
    <>
      <Text style={[styles.muted, { marginBottom: spacing.sm }]}>
        {days.length} day{days.length === 1 ? "" : "s"} with logged meals.
      </Text>

      {days.map((day) => {
        const overTarget = day.caloriesConsumed > day.calorieTarget;
        return (
          <View key={day.date} style={styles.dayRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.dayTitle}>{formatDateLabel(day.date)}</Text>
              <Text style={styles.muted}>{day.date}</Text>
              <Text style={styles.dayStats}>
                {day.caloriesConsumed} / {day.calorieTarget} kcal · {day.mealCount}{" "}
                meal{day.mealCount === 1 ? "" : "s"}
              </Text>
              <Text style={styles.muted}>
                {overTarget
                  ? `${day.caloriesConsumed - day.calorieTarget} kcal over target`
                  : `${day.caloriesRemaining} kcal remaining`}
                {" · "}P {day.proteinG}g · C {day.carbsG}g · F {day.fatG}g
              </Text>
            </View>
            <Pressable
              style={styles.viewBtn}
              onPress={() => setSelectedDate(day.date)}
            >
              <Text style={styles.viewBtnText}>View full day</Text>
            </Pressable>
          </View>
        );
      })}

      {selectedDate ? (
        <DayDetailModal
          date={selectedDate}
          visible={Boolean(selectedDate)}
          onClose={() => setSelectedDate(undefined)}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  muted: { color: colors.muted, fontSize: 13 },
  errorText: { color: "#fca5a5", fontSize: 13 },
  dayRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: spacing.md,
    marginBottom: spacing.sm,
    backgroundColor: colors.surface,
  },
  dayTitle: { color: colors.foreground, fontWeight: "600", fontSize: 15 },
  dayStats: { color: colors.muted, fontSize: 13, marginTop: 4 },
  viewBtn: {
    backgroundColor: "#0284c7",
    borderRadius: 8,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  viewBtnText: { color: "#fff", fontWeight: "600", fontSize: 12 },
  modalRoot: { flex: 1, backgroundColor: colors.background },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalTitle: { color: colors.foreground, fontSize: 18, fontWeight: "700" },
  closeBtn: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  closeBtnText: { color: colors.muted, fontSize: 13 },
  modalContent: { padding: spacing.md, gap: spacing.sm },
  summaryGrid: { gap: spacing.sm, marginBottom: spacing.md },
  summaryStat: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: spacing.sm,
    backgroundColor: colors.surface,
  },
  summaryLabel: { color: colors.muted, fontSize: 11 },
  summaryValue: { color: colors.foreground, fontWeight: "600", fontSize: 13, marginTop: 2 },
  mealCard: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: spacing.md,
    marginBottom: spacing.sm,
    backgroundColor: colors.surface,
  },
  mealHeader: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
  mealTitle: {
    color: colors.foreground,
    fontWeight: "600",
    fontSize: 14,
    textTransform: "capitalize",
  },
  calories: { color: "#7dd3fc", fontWeight: "700", fontSize: 14 },
  detailLine: { color: colors.muted, fontSize: 12, marginTop: 6 },
});
