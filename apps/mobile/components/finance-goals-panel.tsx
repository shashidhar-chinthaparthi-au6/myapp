import { createAuthenticatedClient } from "@/lib/auth";
import type {
  CreateFinanceGoalInput,
  FinanceGoal,
  FinanceSuggestedGoal,
} from "@myapp/shared";
import { colors, spacing } from "@/lib/theme";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";


function formatMoney(currency: string, amount: number) {
  return `${currency} ${amount.toLocaleString()}`;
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
  const [title, setTitle] = useState("");
  const [targetAmount, setTargetAmount] = useState("");
  const [deadline, setDeadline] = useState("");
  const [description, setDescription] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const api = await createAuthenticatedClient();
      setGoals(await api.getFinanceGoals());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  async function addGoal() {
    if (!title.trim()) return;
    setSaving(true);
    try {
      const api = await createAuthenticatedClient();
      const payload: CreateFinanceGoalInput = {
        title: title.trim(),
        description,
        category: "savings",
        targetAmount: targetAmount ? Number(targetAmount) : undefined,
        currentAmount: 0,
        currency,
        deadline: deadline || undefined,
        sourceReportId,
      };
      await api.createFinanceGoal(payload);
      setTitle("");
      setTargetAmount("");
      setDeadline("");
      setDescription("");
      await load();
    } catch (e) {
      Alert.alert("Error", e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  async function recordProgress(goal: FinanceGoal) {
    Alert.prompt(
      "Update progress",
      "Amount added toward this goal",
      async (value) => {
        if (!value?.trim()) return;
        try {
          const api = await createAuthenticatedClient();
          await api.recordFinanceGoalProgress(goal.id, {
            amount: Number(value) || 0,
          });
          await load();
        } catch (e) {
          Alert.alert("Error", e instanceof Error ? e.message : "Failed");
        }
      },
      "plain-text",
      "",
      "numeric"
    );
  }

  const active = goals.filter((g) => g.status === "active");

  return (
    <View style={styles.wrap}>
      <Text style={styles.hint}>
        Set goals from your analysis discussion or add them here. Track progress
        over time.
      </Text>
      <TextInput
        style={styles.input}
        value={title}
        onChangeText={setTitle}
        placeholder="Goal title"
        placeholderTextColor={colors.muted}
      />
      <TextInput
        style={styles.input}
        value={targetAmount}
        onChangeText={setTargetAmount}
        keyboardType="numeric"
        placeholder="Target amount"
        placeholderTextColor={colors.muted}
      />
      <TextInput
        style={styles.input}
        value={deadline}
        onChangeText={setDeadline}
        placeholder="Deadline (YYYY-MM-DD)"
        placeholderTextColor={colors.muted}
      />
      <TextInput
        style={styles.input}
        value={description}
        onChangeText={setDescription}
        placeholder="Notes"
        placeholderTextColor={colors.muted}
      />
      <Pressable
        style={[styles.primaryBtn, saving && styles.disabled]}
        onPress={addGoal}
        disabled={saving || !title.trim()}
      >
        <Text style={styles.primaryBtnText}>Add goal</Text>
      </Pressable>

      {loading ? (
        <ActivityIndicator color={colors.accent} />
      ) : active.length === 0 ? (
        <Text style={styles.empty}>No active goals yet.</Text>
      ) : (
        active.map((goal) => {
          const pct =
            goal.targetAmount && goal.targetAmount > 0
              ? Math.min(
                  100,
                  Math.round((goal.currentAmount / goal.targetAmount) * 100)
                )
              : 0;
          return (
            <View key={goal.id} style={styles.card}>
              <Text style={styles.cardTitle}>{goal.title}</Text>
              <Text style={styles.cardMeta}>
                {formatMoney(goal.currency, goal.currentAmount)}
                {goal.targetAmount != null
                  ? ` / ${formatMoney(goal.currency, goal.targetAmount)}`
                  : ""}
                {goal.deadline ? ` · ${goal.deadline}` : ""}
              </Text>
              {goal.targetAmount != null && goal.targetAmount > 0 && (
                <Text style={styles.cardMeta}>{pct}% complete</Text>
              )}
              <Pressable onPress={() => recordProgress(goal)}>
                <Text style={styles.link}>Update progress</Text>
              </Pressable>
            </View>
          );
        })
      )}
    </View>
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
  if (!goals.length) return null;

  async function save(goal: FinanceSuggestedGoal) {
    try {
      const api = await createAuthenticatedClient();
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
    } catch (e) {
      Alert.alert("Error", e instanceof Error ? e.message : "Failed to save");
    }
  }

  return (
    <View style={styles.suggestedWrap}>
      <Text style={styles.suggestedTitle}>Suggested goals</Text>
      {goals.map((goal) => (
        <View key={goal.title} style={styles.suggestedRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle}>{goal.title}</Text>
            <Text style={styles.cardMeta}>
              {goal.targetAmount != null
                ? `${currency ?? "INR"} ${goal.targetAmount.toLocaleString()}`
                : "No target"}
            </Text>
          </View>
          <Pressable style={styles.saveBtn} onPress={() => save(goal)}>
            <Text style={styles.saveBtnText}>Save</Text>
          </Pressable>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  hint: { color: colors.muted, fontSize: 13 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    color: colors.foreground,
    backgroundColor: colors.surface,
  },
  primaryBtn: {
    backgroundColor: "#059669",
    borderRadius: 8,
    paddingVertical: spacing.sm,
    alignItems: "center",
  },
  primaryBtnText: { color: "#fff", fontWeight: "600" },
  disabled: { opacity: 0.5 },
  empty: { color: colors.muted, textAlign: "center", padding: spacing.md },
  card: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: spacing.sm,
    backgroundColor: colors.surface,
    gap: 4,
  },
  cardTitle: { color: colors.foreground, fontWeight: "600" },
  cardMeta: { color: colors.muted, fontSize: 12 },
  link: { color: "#6ee7b7", fontSize: 12, marginTop: 4 },
  suggestedWrap: {
    borderWidth: 1,
    borderColor: "rgba(20,184,166,0.35)",
    backgroundColor: "rgba(20,184,166,0.08)",
    borderRadius: 8,
    padding: spacing.sm,
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  suggestedTitle: { color: "#99f6e4", fontSize: 12, fontWeight: "600" },
  suggestedRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  saveBtn: {
    backgroundColor: "#0d9488",
    borderRadius: 6,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
  },
  saveBtnText: { color: "#fff", fontSize: 12, fontWeight: "600" },
});
