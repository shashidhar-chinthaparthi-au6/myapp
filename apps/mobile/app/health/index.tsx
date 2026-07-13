import { DietChatPanel } from "@/components/diet-chat-panel";
import { DietIntakeHistory } from "@/components/diet-intake-history";
import { createApiClient, isUsageLimitError } from "@myapp/shared";
import type {
  CreateDietFoodInput,
  CreateDietMealLogInput,
  CreateExerciseLogInput,
  DietOverview,
  ExerciseOverview,
  MealType,
} from "@myapp/shared";
import { getApiBaseUrl } from "@/lib/api";
import { colors, spacing } from "@/lib/theme";
import * as DocumentPicker from "expo-document-picker";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

type MainSection = "diet" | "exercise";
type DietTab = "today" | "foods" | "history";

export default function HealthScreen() {
  const api = createApiClient(getApiBaseUrl());
  const [section, setSection] = useState<MainSection>("diet");
  const [dietTab, setDietTab] = useState<DietTab>("today");
  const [diet, setDiet] = useState<DietOverview>();
  const [exercise, setExercise] = useState<ExerciseOverview>();
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);

  const [foodName, setFoodName] = useState("");
  const [foodCalories, setFoodCalories] = useState("");
  const [mealName, setMealName] = useState("");
  const [mealCalories, setMealCalories] = useState("");
  const [mealType, setMealType] = useState<MealType>("lunch");
  const [workoutName, setWorkoutName] = useState("");
  const [workoutMinutes, setWorkoutMinutes] = useState("30");

  const loadDiet = useCallback(async () => {
    setDiet(await api.getDietOverview());
  }, [api]);

  const loadExercise = useCallback(async () => {
    setExercise(await api.getExerciseOverview());
  }, [api]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.all([loadDiet(), loadExercise()]);
    } catch (e) {
      Alert.alert("Error", e instanceof Error ? e.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, [loadDiet, loadExercise]);

  useEffect(() => {
    load();
  }, [load]);

  async function addFood() {
    if (!foodName.trim() || !foodCalories) return;
    const input: CreateDietFoodInput = {
      name: foodName.trim(),
      caloriesPerServing: Number(foodCalories),
      servingSize: "1 serving",
    };
    await api.createDietFood(input);
    setFoodName("");
    setFoodCalories("");
    await loadDiet();
  }

  async function addMeal() {
    if (!mealName.trim() || !mealCalories) return;
    const input: CreateDietMealLogInput = {
      name: mealName.trim(),
      mealType,
      calories: Number(mealCalories),
    };
    await api.createDietMealLog(input);
    setMealName("");
    setMealCalories("");
    await loadDiet();
  }

  async function scanFoodPhoto() {
    const result = await DocumentPicker.getDocumentAsync({
      type: "image/*",
      copyToCacheDirectory: true,
    });
    if (result.canceled || !result.assets?.[0]) return;

    setScanning(true);
    try {
      const asset = result.assets[0];
      const { attachment } = await api.uploadChatAttachment(
        {
          uri: asset.uri,
          name: asset.name ?? "food.jpg",
          type: asset.mimeType ?? "image/jpeg",
        },
        "health"
      );
      await api.scanFoodImage({ attachmentId: attachment.id, mealType });
      await loadDiet();
      Alert.alert("Saved", "Meal logged from photo with estimated calories.");
    } catch (e) {
      if (isUsageLimitError(e)) {
        Alert.alert("Usage limit", e.message);
      } else {
        Alert.alert("Scan failed", e instanceof Error ? e.message : "Try again");
      }
    } finally {
      setScanning(false);
    }
  }

  async function logWorkout() {
    if (!workoutName.trim()) return;
    const input: CreateExerciseLogInput = {
      name: workoutName.trim(),
      exerciseType: "cardio",
      durationMinutes: Number(workoutMinutes) || 30,
    };
    await api.createExerciseLog(input);
    setWorkoutName("");
    await loadExercise();
  }

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.root}
        contentContainerStyle={[
          styles.content,
          section === "diet" && styles.contentWithChat,
        ]}
      >
      <Text style={styles.title}>Health</Text>

      <View style={styles.row}>
        {(["diet", "exercise"] as MainSection[]).map((s) => (
          <Pressable
            key={s}
            style={[styles.sectionBtn, section === s && styles.sectionBtnActive]}
            onPress={() => setSection(s)}
          >
            <Text
              style={[
                styles.sectionBtnText,
                section === s && styles.sectionBtnTextActive,
              ]}
            >
              {s === "diet" ? "Diet" : "Exercise"}
            </Text>
          </Pressable>
        ))}
      </View>

      {section === "diet" && diet && (
        <>
          <View style={styles.row}>
            {(
              [
                ["today", "Today"],
                ["foods", "Foods"],
                ["history", "History"],
              ] as const
            ).map(([id, label]) => (
              <Pressable
                key={id}
                style={[styles.tab, dietTab === id && styles.tabActive]}
                onPress={() => setDietTab(id)}
              >
                <Text style={[styles.tabText, dietTab === id && styles.tabTextActive]}>
                  {label}
                </Text>
              </Pressable>
            ))}
          </View>

          {diet.profile.dietPlanSummary ? (
            <View style={styles.planBox}>
              <Text style={styles.planTitle}>Agreed plan</Text>
              <Text style={styles.muted}>{diet.profile.dietPlanSummary}</Text>
            </View>
          ) : null}

          {dietTab === "today" && (
            <>
              <Text style={styles.stat}>
                {diet.daySummary.caloriesConsumed} / {diet.daySummary.calorieTarget}{" "}
                kcal · {diet.daySummary.caloriesRemaining} left
              </Text>
              <TextInput
                style={styles.input}
                placeholder="What did you eat?"
                placeholderTextColor={colors.muted}
                value={mealName}
                onChangeText={setMealName}
              />
              <TextInput
                style={styles.input}
                placeholder="Calories"
                placeholderTextColor={colors.muted}
                keyboardType="numeric"
                value={mealCalories}
                onChangeText={setMealCalories}
              />
              <Pressable style={styles.primaryBtn} onPress={addMeal}>
                <Text style={styles.primaryBtnText}>Log meal</Text>
              </Pressable>
              <Pressable
                style={[styles.secondaryBtn, scanning && styles.disabled]}
                onPress={scanFoodPhoto}
                disabled={scanning}
              >
                <Text style={styles.secondaryBtnText}>
                  {scanning ? "Analyzing..." : "📷 Scan food photo"}
                </Text>
              </Pressable>
              {diet.meals.map((meal) => (
                <View key={meal.id} style={styles.card}>
                  <Text style={styles.cardTitle}>
                    {meal.mealType}: {meal.name}
                  </Text>
                  <Text style={styles.muted}>
                    {meal.calories} kcal
                    {meal.source === "image_scan" ? " · photo" : ""}
                  </Text>
                </View>
              ))}
            </>
          )}

          {dietTab === "foods" && (
            <>
              <TextInput
                style={styles.input}
                placeholder="Food name"
                placeholderTextColor={colors.muted}
                value={foodName}
                onChangeText={setFoodName}
              />
              <TextInput
                style={styles.input}
                placeholder="Calories per serving"
                placeholderTextColor={colors.muted}
                keyboardType="numeric"
                value={foodCalories}
                onChangeText={setFoodCalories}
              />
              <Pressable style={styles.primaryBtn} onPress={addFood}>
                <Text style={styles.primaryBtnText}>Add food</Text>
              </Pressable>
              {diet.foods.map((food) => (
                <View key={food.id} style={styles.card}>
                  <Text style={styles.cardTitle}>{food.name}</Text>
                  <Text style={styles.muted}>
                    {food.caloriesPerServing} cal / {food.servingSize}
                  </Text>
                </View>
              ))}
            </>
          )}

          {dietTab === "history" && <DietIntakeHistory />}

        </>
      )}

      {section === "exercise" && exercise && (
        <>
          <Text style={styles.stat}>
            {exercise.weekSummary.minutesLogged} /{" "}
            {exercise.weekSummary.weeklyGoalMinutes} min this week
          </Text>
          <TextInput
            style={styles.input}
            placeholder="Workout name"
            placeholderTextColor={colors.muted}
            value={workoutName}
            onChangeText={setWorkoutName}
          />
          <TextInput
            style={styles.input}
            placeholder="Minutes"
            placeholderTextColor={colors.muted}
            keyboardType="numeric"
            value={workoutMinutes}
            onChangeText={setWorkoutMinutes}
          />
          <Pressable style={styles.primaryBtn} onPress={logWorkout}>
            <Text style={styles.primaryBtnText}>Log workout</Text>
          </Pressable>
          {exercise.logs.slice(0, 15).map((log) => (
            <View key={log.id} style={styles.card}>
              <Text style={styles.cardTitle}>{log.name}</Text>
              <Text style={styles.muted}>
                {log.durationMinutes ?? 0} min ·{" "}
                {new Date(log.loggedAt).toLocaleDateString()}
              </Text>
            </View>
          ))}
        </>
      )}
      </ScrollView>

      {section === "diet" && diet && (
        <DietChatPanel defaultOpen onDataChanged={loadDiet} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  root: { flex: 1 },
  content: { padding: spacing.md, paddingBottom: spacing.xl },
  contentWithChat: { paddingBottom: 220 },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: colors.background,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    color: colors.foreground,
    marginBottom: spacing.md,
  },
  row: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginBottom: spacing.md },
  sectionBtn: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  sectionBtnActive: { backgroundColor: "#0284c7", borderColor: "#0284c7" },
  sectionBtnText: { color: colors.muted, fontWeight: "600", textTransform: "capitalize" },
  sectionBtnTextActive: { color: "#fff" },
  tab: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  tabActive: { backgroundColor: "#0284c7", borderColor: "#0284c7" },
  tabText: { color: colors.muted, fontSize: 13 },
  tabTextActive: { color: "#fff" },
  stat: { color: colors.foreground, fontWeight: "600", marginBottom: spacing.sm },
  planBox: {
    borderWidth: 1,
    borderColor: "rgba(16,185,129,0.3)",
    borderRadius: 8,
    padding: spacing.sm,
    marginBottom: spacing.md,
    backgroundColor: "rgba(16,185,129,0.08)",
  },
  planTitle: { color: "#6ee7b7", fontWeight: "600", marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: spacing.md,
    color: colors.foreground,
    backgroundColor: colors.surface,
    marginBottom: spacing.sm,
  },
  primaryBtn: {
    backgroundColor: "#0284c7",
    borderRadius: 8,
    padding: spacing.md,
    alignItems: "center",
    marginBottom: spacing.sm,
  },
  primaryBtnText: { color: "#fff", fontWeight: "600" },
  secondaryBtn: {
    borderWidth: 1,
    borderColor: "rgba(56,189,248,0.4)",
    borderRadius: 8,
    padding: spacing.md,
    alignItems: "center",
    marginBottom: spacing.md,
    backgroundColor: "rgba(56,189,248,0.08)",
  },
  secondaryBtnText: { color: "#7dd3fc", fontWeight: "600" },
  disabled: { opacity: 0.5 },
  card: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: spacing.md,
    marginBottom: spacing.sm,
    backgroundColor: colors.surface,
  },
  cardTitle: { color: colors.foreground, fontWeight: "600" },
  muted: { color: colors.muted, fontSize: 13, marginTop: 2 },
});
