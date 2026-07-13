import { createApiClient, isUsageLimitError } from "@myapp/shared";
import type { DietChatTurn, DietSuggestedFood } from "@myapp/shared";
import { getApiBaseUrl } from "@/lib/api";
import { colors, spacing } from "@/lib/theme";
import { useCallback, useEffect, useRef, useState } from "react";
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

export function DietChatPanel({
  defaultOpen = true,
  onDataChanged,
}: {
  defaultOpen?: boolean;
  onDataChanged?: () => void;
}) {
  const api = createApiClient(getApiBaseUrl());
  const [open, setOpen] = useState(defaultOpen);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<DietChatTurn[]>([]);
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    setOpen(defaultOpen);
  }, [defaultOpen]);

  const loadConversation = useCallback(async () => {
    try {
      const conversation = await api.getDietConversation();
      setHistory(conversation.messages ?? []);
    } catch {
      setHistory([]);
    }
  }, [api]);

  useEffect(() => {
    loadConversation();
  }, [loadConversation]);

  useEffect(() => {
    if (open) {
      scrollRef.current?.scrollToEnd({ animated: true });
    }
  }, [history, loading, open]);

  async function addSuggestedFoods(foods: DietSuggestedFood[]) {
    for (const food of foods) {
      await api.createDietFood({
        name: food.name,
        category: food.category,
        caloriesPerServing: food.caloriesPerServing,
        servingSize: food.servingSize,
        unit: food.unit,
        proteinG: food.proteinG,
        carbsG: food.carbsG,
        fatG: food.fatG,
        notes: food.notes,
      });
    }
    onDataChanged?.();
  }

  async function send() {
    const text = input.trim();
    if (!text || loading) return;

    const userTurn: DietChatTurn = { role: "user", content: text };
    const nextHistory = [...history, userTurn];
    setHistory(nextHistory);
    setInput("");
    setLoading(true);

    try {
      const res = await api.chatDiet({ message: text, history });
      setHistory([
        ...nextHistory,
        {
          role: "assistant",
          content: res.message,
          suggestedFoods: res.suggestedFoods,
          dailyPlan: res.dailyPlan,
        },
      ]);
      onDataChanged?.();
    } catch (e) {
      if (isUsageLimitError(e)) {
        Alert.alert("Usage limit", e.message);
      } else {
        Alert.alert("Chat failed", e instanceof Error ? e.message : "Try again");
      }
    } finally {
      setLoading(false);
    }
  }

  const panelBody = (
    <>
      <ScrollView
        ref={scrollRef}
        style={styles.messages}
        nestedScrollEnabled
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
      >
        {history.length === 0 && (
          <Text style={styles.placeholder}>
            Discuss your diet plan or log what you ate — e.g. &quot;I had 2 rotis and
            dal for lunch&quot;
          </Text>
        )}
        {history.map((turn, i) => (
          <View key={i} style={styles.turnWrap}>
            <Text
              style={[
                styles.turn,
                turn.role === "user" ? styles.userTurn : styles.assistantTurn,
              ]}
            >
              {turn.content}
            </Text>
            {turn.role === "assistant" && turn.suggestedFoods?.length ? (
              <View style={styles.suggestBox}>
                <Text style={styles.suggestTitle}>Foods to add</Text>
                {turn.suggestedFoods.map((food, j) => (
                  <Text key={j} style={styles.suggestItem}>
                    {food.name} — {food.caloriesPerServing} cal
                  </Text>
                ))}
                <Pressable
                  style={styles.suggestBtn}
                  onPress={() => addSuggestedFoods(turn.suggestedFoods!)}
                >
                  <Text style={styles.suggestBtnText}>Add all to My Foods</Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        ))}
        {loading && <ActivityIndicator color={colors.accent} style={{ marginTop: 8 }} />}
      </ScrollView>

      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          placeholder="Discuss diet, plan meals, log what you ate..."
          placeholderTextColor={colors.muted}
          value={input}
          onChangeText={setInput}
          editable={!loading}
        />
        <Pressable
          style={[styles.sendBtn, (!input.trim() || loading) && styles.disabled]}
          onPress={send}
          disabled={!input.trim() || loading}
        >
          <Text style={styles.sendBtnText}>Send</Text>
        </Pressable>
      </View>
    </>
  );

  return (
    <View style={styles.panel}>
      <Pressable style={styles.header} onPress={() => setOpen(!open)}>
        <Text style={styles.headerTitle}>Diet chat</Text>
        <Text style={styles.headerAction}>{open ? "Hide" : "Show"}</Text>
      </Pressable>
      {open && <View style={styles.body}>{panelBody}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  headerTitle: { color: colors.foreground, fontWeight: "600" },
  headerAction: { color: colors.muted, fontSize: 12 },
  body: { paddingHorizontal: spacing.md, paddingBottom: spacing.md, gap: spacing.sm },
  messages: { maxHeight: 120 },
  placeholder: { color: colors.muted, fontSize: 13, lineHeight: 18 },
  turnWrap: { marginBottom: spacing.sm },
  turn: { fontSize: 13, lineHeight: 18 },
  userTurn: { color: colors.foreground, textAlign: "right" },
  assistantTurn: { color: colors.muted },
  suggestBox: {
    marginTop: 4,
    borderWidth: 1,
    borderColor: "rgba(16,185,129,0.3)",
    borderRadius: 8,
    padding: spacing.sm,
    backgroundColor: "rgba(16,185,129,0.08)",
  },
  suggestTitle: { color: "#6ee7b7", fontWeight: "600", fontSize: 12, marginBottom: 4 },
  suggestItem: { color: colors.muted, fontSize: 12 },
  suggestBtn: {
    marginTop: spacing.sm,
    backgroundColor: "#059669",
    borderRadius: 6,
    paddingVertical: 6,
    alignItems: "center",
  },
  suggestBtnText: { color: "#fff", fontSize: 12, fontWeight: "600" },
  inputRow: { flexDirection: "row", gap: spacing.sm, alignItems: "center" },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: spacing.sm,
    color: colors.foreground,
    backgroundColor: colors.background,
    minHeight: 44,
  },
  sendBtn: {
    backgroundColor: "#0284c7",
    borderRadius: 8,
    paddingHorizontal: spacing.md,
    minHeight: 44,
    justifyContent: "center",
  },
  sendBtnText: { color: "#fff", fontWeight: "600" },
  disabled: { opacity: 0.5 },
});
