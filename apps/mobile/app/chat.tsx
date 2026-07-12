import { createAuthenticatedClient } from "@/lib/auth";
import { TokenUsageBar } from "@/components/token-usage-bar";
import type { AgentRun, AIPreset, ChatMessage } from "@myapp/shared";
import {
  formatAgentRunMessage,
  isDevRequest,
  shouldRunAgent,
  sumMessageTokens,
} from "@myapp/shared";
import { colors, spacing } from "@/lib/theme";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

export default function ChatScreen() {
  const [presets, setPresets] = useState<AIPreset[]>([]);
  const [selectedPresetId, setSelectedPresetId] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const [sessionTokens, setSessionTokens] = useState(0);
  const [lastRequestTokens, setLastRequestTokens] = useState<number>();
  const [activeRun, setActiveRun] = useState<AgentRun | null>(null);
  const [runMessageIndex, setRunMessageIndex] = useState<number | null>(null);
  const [acting, setActing] = useState(false);
  const listRef = useRef<FlatList>(null);

  const selectedPreset = presets.find((p) => p.id === selectedPresetId);

  useEffect(() => {
    setSessionTokens(sumMessageTokens(messages));
  }, [messages]);

  useEffect(() => {
    createAuthenticatedClient()
      .then((api) => api.getPresets())
      .then((data) => {
        setPresets(data);
        const d = data.find((p) => p.isDefault) ?? data[0];
        if (d) setSelectedPresetId(d.id);
      })
      .catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    if (
      !activeRun ||
      ["completed", "failed", "rejected"].includes(activeRun.status) ||
      runMessageIndex === null
    ) {
      return;
    }

    setMessages((prev) => {
      const updated = [...prev];
      if (updated[runMessageIndex]) {
        updated[runMessageIndex] = {
          role: "assistant",
          content: formatAgentRunMessage(activeRun),
        };
      }
      return updated;
    });

    const interval = setInterval(async () => {
      try {
        const api = await createAuthenticatedClient();
        const run = await api.getAgentRun(activeRun.id);
        setActiveRun(run);
      } catch {
        // ignore poll errors
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [activeRun, runMessageIndex]);

  const sendMessage = useCallback(async () => {
    if (!input.trim() || loading) return;

    const userMessage = input.trim();
    setInput("");
    setError(undefined);
    setLoading(true);
    setRunMessageIndex(null);
    setActiveRun(null);

    const assistantIndex = messages.length + 1;
    setMessages((prev) => [
      ...prev,
      { role: "user", content: userMessage },
      { role: "assistant", content: "" },
    ]);

    try {
      const api = await createAuthenticatedClient();
      let fullContent = "";
      for await (const chunk of api.streamChatEvents({
        message: userMessage,
        presetId: selectedPresetId || undefined,
      })) {
        if (chunk.agentRunId) {
          const run = await api.getAgentRun(chunk.agentRunId);
          setActiveRun(run);
          setRunMessageIndex(assistantIndex);
        }
        if (chunk.content) {
          fullContent += chunk.content;
          setMessages((prev) => {
            const updated = [...prev];
            updated[assistantIndex] = {
              role: "assistant",
              content: fullContent,
            };
            return updated;
          });
        }
        if (chunk.usage) {
          setLastRequestTokens(chunk.usage.totalTokens);
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to send");
      setMessages((prev) => prev.slice(0, -2));
    } finally {
      setLoading(false);
    }
  }, [input, loading, selectedPresetId, messages.length]);

  async function approveRun() {
    if (!activeRun) return;
    setActing(true);
    try {
      const api = await createAuthenticatedClient();
      const updated = await api.approveAgentRun(activeRun.id);
      setActiveRun(updated);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Approve failed");
    } finally {
      setActing(false);
    }
  }

  async function rejectRun() {
    if (!activeRun) return;
    setActing(true);
    try {
      const api = await createAuthenticatedClient();
      const updated = await api.rejectAgentRun(activeRun.id);
      setActiveRun(updated);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Reject failed");
    } finally {
      setActing(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={90}
    >
      <TokenUsageBar
        preset={selectedPreset}
        sessionTokens={sessionTokens}
        lastRequestTokens={lastRequestTokens}
      />

      {presets.length === 0 && (
        <View style={styles.banner}>
          <Text style={styles.bannerText}>
            Sign in and create a preset in Settings first.
          </Text>
        </View>
      )}

      {error && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(_, i) => String(i)}
        contentContainerStyle={styles.messageList}
        onContentSizeChange={() => listRef.current?.scrollToEnd()}
        ListEmptyComponent={
          <Text style={styles.empty}>
            Ask anything. For code changes, describe what to build — progress stays
            in chat.
          </Text>
        }
        renderItem={({ item, index }) => (
          <View>
            <View
              style={[
                styles.bubble,
                item.role === "user" ? styles.userBubble : styles.assistantBubble,
              ]}
            >
              <Text
                style={[
                  styles.bubbleText,
                  item.role === "user" && styles.userBubbleText,
                ]}
              >
                {item.content ||
                  (loading && index === messages.length - 1 ? "..." : "")}
              </Text>
            </View>
            {index === runMessageIndex &&
              activeRun?.status === "awaiting_approval" && (
                <View style={styles.actionRow}>
                  <Pressable
                    style={[styles.approveBtn, acting && styles.disabled]}
                    onPress={approveRun}
                    disabled={acting}
                  >
                    <Text style={styles.approveText}>Approve & Push</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.rejectBtn, acting && styles.disabled]}
                    onPress={rejectRun}
                    disabled={acting}
                  >
                    <Text style={styles.rejectText}>Reject</Text>
                  </Pressable>
                </View>
              )}
          </View>
        )}
      />

      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          value={input}
          onChangeText={setInput}
          placeholder={
            shouldRunAgent(input)
              ? "Build request..."
              : "Ask a question or request a change..."
          }
          placeholderTextColor={colors.muted}
          editable={!loading && presets.length > 0}
          multiline
        />
        <Pressable
          style={[styles.sendButton, (loading || !input.trim()) && styles.disabled]}
          onPress={sendMessage}
          disabled={loading || !input.trim() || presets.length === 0}
        >
          {loading ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Text style={styles.sendText}>
              {isDevRequest(input) ? "Build" : "Send"}
            </Text>
          )}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  banner: {
    backgroundColor: "rgba(251,191,36,0.15)",
    padding: spacing.sm,
    margin: spacing.md,
    borderRadius: 8,
  },
  bannerText: { color: colors.warning, fontSize: 13 },
  errorBanner: {
    backgroundColor: "rgba(248,113,113,0.15)",
    padding: spacing.sm,
    marginHorizontal: spacing.md,
    borderRadius: 8,
  },
  errorText: { color: colors.error, fontSize: 13 },
  messageList: { padding: spacing.md, gap: spacing.sm },
  empty: { color: colors.muted, textAlign: "center", marginTop: spacing.xl },
  bubble: {
    maxWidth: "85%",
    borderRadius: 12,
    padding: spacing.sm + 4,
    marginBottom: spacing.sm,
  },
  userBubble: { alignSelf: "flex-end", backgroundColor: colors.accent },
  assistantBubble: {
    alignSelf: "flex-start",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  bubbleText: { color: colors.foreground, fontSize: 14, lineHeight: 20 },
  userBubbleText: { color: "#fff" },
  actionRow: {
    flexDirection: "row",
    gap: spacing.sm,
    marginBottom: spacing.sm,
    paddingLeft: spacing.sm,
  },
  approveBtn: {
    backgroundColor: "#16a34a",
    borderRadius: 8,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
  },
  approveText: { color: "#fff", fontSize: 12, fontWeight: "600" },
  rejectBtn: {
    borderWidth: 1,
    borderColor: colors.error,
    borderRadius: 8,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
  },
  rejectText: { color: colors.error, fontSize: 12 },
  inputRow: {
    flexDirection: "row",
    gap: spacing.sm,
    padding: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  input: {
    flex: 1,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    color: colors.foreground,
    maxHeight: 100,
  },
  sendButton: {
    backgroundColor: colors.accent,
    borderRadius: 10,
    paddingHorizontal: spacing.md,
    justifyContent: "center",
    minWidth: 64,
    alignItems: "center",
  },
  sendText: { color: "#fff", fontWeight: "600" },
  disabled: { opacity: 0.5 },
});
