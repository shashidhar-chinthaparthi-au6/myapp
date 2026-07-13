import { createApiClient, isUsageLimitError } from "@myapp/shared";
import type {
  ChatAttachmentRef,
  HealthAdviceResponse,
  HealthChatTurn,
  UsageLimitExceededDetails,
} from "@myapp/shared";
import { colors, spacing } from "@/lib/theme";
import { useEffect, useRef, useState } from "react";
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
import { getApiBaseUrl } from "@/lib/api";
import { HealthAnalysisView } from "./health-analysis-view";

const MAX_ATTACHMENTS = 5;

export function HealthAdvicePanel({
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
  const [history, setHistory] = useState<HealthChatTurn[]>([]);
  const [latestAdvice, setLatestAdvice] = useState<HealthAdviceResponse>();
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    setOpen(defaultOpen);
  }, [defaultOpen]);

  async function send(message: string) {
    const trimmed = message.trim();
    if (!trimmed || loading) return;

    const userTurn: HealthChatTurn = { role: "user", content: trimmed };
    const nextHistory = [...history, userTurn];
    setHistory(nextHistory);
    setInput("");
    setLoading(true);

    try {
      const res = await api.chatHealth({ message: trimmed, history });
      setHistory([...nextHistory, { role: "assistant", content: res.message }]);
      if (res.type === "advice" || res.type === "analysis") {
        setLatestAdvice(res);
      }
      onDataChanged?.();
    } catch (e) {
      if (isUsageLimitError(e)) {
        Alert.alert("Usage limit reached", e.message);
      }
      setHistory([
        ...nextHistory,
        {
          role: "assistant",
          content: e instanceof Error ? e.message : "Something went wrong",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.panel}>
      <Pressable style={styles.header} onPress={() => setOpen(!open)}>
        <Text style={styles.headerTitle}>Health chat</Text>
        <Text style={styles.headerAction}>{open ? "Hide" : "Show"}</Text>
      </Pressable>

      {open && (
        <View style={styles.body}>
          {latestAdvice &&
            (latestAdvice.type === "analysis" ||
              latestAdvice.type === "advice") && (
              <View style={styles.analysisWrap}>
                <HealthAnalysisView analysis={latestAdvice} />
              </View>
            )}

          <ScrollView ref={scrollRef} style={styles.messages} nestedScrollEnabled>
            {history.length === 0 && (
              <Text style={styles.hint}>
                Ask about medications, appointments, or vitals. Not medical
                advice — consult your doctor for diagnosis.
              </Text>
            )}
            {history.map((turn, i) => (
              <Text
                key={i}
                style={[
                  styles.turn,
                  turn.role === "user" ? styles.userTurn : styles.assistantTurn,
                ]}
              >
                {turn.content}
              </Text>
            ))}
            {loading && (
              <ActivityIndicator color={colors.accent} style={{ marginTop: 8 }} />
            )}
          </ScrollView>

          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              value={input}
              onChangeText={setInput}
              placeholder="Ask about your health data..."
              placeholderTextColor={colors.muted}
              editable={!loading}
            />
            <Pressable
              style={[styles.sendBtn, (!input.trim() || loading) && styles.disabled]}
              onPress={() => send(input)}
              disabled={!input.trim() || loading}
            >
              <Text style={styles.sendBtnText}>Send</Text>
            </Pressable>
          </View>
        </View>
      )}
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
  analysisWrap: {
    borderWidth: 1,
    borderColor: "rgba(56,189,248,0.25)",
    borderRadius: 8,
    padding: spacing.sm,
    backgroundColor: "rgba(56,189,248,0.06)",
  },
  messages: { maxHeight: 160 },
  hint: { color: colors.muted, fontSize: 13, marginBottom: spacing.sm },
  turn: { fontSize: 13, marginBottom: 6, lineHeight: 18 },
  userTurn: { color: colors.foreground, textAlign: "right" },
  assistantTurn: { color: colors.muted },
  inputRow: { flexDirection: "row", gap: spacing.sm },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: spacing.sm,
    color: colors.foreground,
    backgroundColor: colors.background,
  },
  sendBtn: {
    backgroundColor: "#0284c7",
    borderRadius: 8,
    paddingHorizontal: spacing.md,
    justifyContent: "center",
  },
  sendBtnText: { color: "#fff", fontWeight: "600" },
  disabled: { opacity: 0.5 },
});
