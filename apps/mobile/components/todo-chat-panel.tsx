import { createAuthenticatedClient } from "@/lib/auth";
import type { TodoCategory, TodoChatResponse, TodoChatTurn } from "@myapp/shared";
import { colors, spacing } from "@/lib/theme";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

interface TodoChatPanelProps {
  category: TodoCategory;
  onTodoCreated?: () => void;
}

export function TodoChatPanel({ category, onTodoCreated }: TodoChatPanelProps) {
  const [open, setOpen] = useState(true);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<TodoChatTurn[]>([]);
  const [mcq, setMcq] = useState<TodoChatResponse["mcq"]>();
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    scrollRef.current?.scrollToEnd({ animated: true });
  }, [history, mcq, loading]);

  async function send(
    message: string,
    mcqAnswer?: { field: string; value: string }
  ) {
    if (!message.trim() || loading) return;

    const userTurn: TodoChatTurn = { role: "user", content: message.trim() };
    const nextHistory = [...history, userTurn];
    setHistory(nextHistory);
    setInput("");
    setMcq(undefined);
    setLoading(true);

    try {
      const api = await createAuthenticatedClient();
      const res = await api.chatTodos({
        message: message.trim(),
        category,
        history,
        mcqAnswer,
      });

      setHistory([...nextHistory, { role: "assistant", content: res.message }]);

      if (res.type === "mcq" && res.mcq) {
        setMcq(res.mcq);
      }

      if (res.type === "todo_created" || res.type === "todos_created") {
        onTodoCreated?.();
      }
    } catch (e) {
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

  function handleMcq(optionId: string, label: string) {
    if (!mcq) return;
    send(label, { field: mcq.field, value: optionId });
  }

  return (
    <View style={styles.panel}>
      <Pressable style={styles.header} onPress={() => setOpen(!open)}>
        <Text style={styles.headerTitle}>AI task assistant</Text>
        <Text style={styles.headerAction}>{open ? "Hide" : "Show"}</Text>
      </Pressable>

      {open && (
        <View style={styles.body}>
          <ScrollView
            ref={scrollRef}
            style={styles.messages}
            contentContainerStyle={styles.messagesContent}
          >
            {history.length === 0 && (
              <Text style={styles.hint}>
                Describe a task or paste a list — each item becomes its own
                task in the current tab.
              </Text>
            )}
            {history.map((turn, i) => (
              <View
                key={i}
                style={[
                  styles.bubbleWrap,
                  turn.role === "user" ? styles.bubbleWrapUser : styles.bubbleWrapBot,
                ]}
              >
                <Text
                  style={[
                    styles.bubble,
                    turn.role === "user" ? styles.bubbleUser : styles.bubbleBot,
                  ]}
                >
                  {turn.content}
                </Text>
              </View>
            ))}
            {loading && <Text style={styles.hint}>Thinking...</Text>}
          </ScrollView>

          {mcq && (
            <View style={styles.mcqBox}>
              <Text style={styles.mcqQuestion}>{mcq.question}</Text>
              <View style={styles.mcqOptions}>
                {mcq.options.map((opt) => (
                  <Pressable
                    key={opt.id}
                    style={styles.mcqBtn}
                    disabled={loading}
                    onPress={() => handleMcq(opt.id, opt.label)}
                  >
                    <Text style={styles.mcqBtnText}>{opt.label}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}

          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              value={input}
              onChangeText={setInput}
              placeholder="Describe a task to create..."
              placeholderTextColor={colors.muted}
              editable={!loading}
            />
            <Pressable
              style={[styles.sendBtn, (loading || !input.trim()) && styles.disabled]}
              onPress={() => send(input)}
              disabled={loading || !input.trim()}
            >
              {loading ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.sendBtnText}>Send</Text>
              )}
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
    alignItems: "center",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  headerTitle: { color: colors.foreground, fontWeight: "600" },
  headerAction: { color: colors.muted, fontSize: 12 },
  body: { paddingHorizontal: spacing.md, paddingBottom: spacing.md },
  messages: {
    maxHeight: 180,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    backgroundColor: colors.background,
    marginBottom: spacing.sm,
  },
  messagesContent: { padding: spacing.sm, gap: spacing.sm },
  hint: { color: colors.muted, fontSize: 13, lineHeight: 18 },
  bubbleWrap: { maxWidth: "85%" },
  bubbleWrapUser: { alignSelf: "flex-end" },
  bubbleWrapBot: { alignSelf: "flex-start" },
  bubble: {
    fontSize: 13,
    lineHeight: 18,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    borderRadius: 10,
  },
  bubbleUser: {
    backgroundColor: "rgba(99,102,241,0.25)",
    color: colors.foreground,
  },
  bubbleBot: {
    backgroundColor: colors.surface,
    color: colors.muted,
  },
  mcqBox: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: spacing.sm,
    marginBottom: spacing.sm,
    backgroundColor: colors.background,
  },
  mcqQuestion: { color: colors.foreground, fontWeight: "600", marginBottom: spacing.sm },
  mcqOptions: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  mcqBtn: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
  },
  mcqBtnText: { color: colors.foreground, fontSize: 12 },
  inputRow: { flexDirection: "row", gap: spacing.sm },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    color: colors.foreground,
    backgroundColor: colors.background,
  },
  sendBtn: {
    backgroundColor: colors.accent,
    borderRadius: 8,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: 44,
    justifyContent: "center",
    alignItems: "center",
  },
  sendBtnText: { color: "#fff", fontWeight: "600" },
  disabled: { opacity: 0.5 },
});
