import { createAuthenticatedClient } from "@/lib/auth";
import type { AIPreset, ChatMessage } from "@myapp/shared";
import { colors, spacing } from "@/lib/theme";
import { router } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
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
  const [devMode, setDevMode] = useState(false);
  const [error, setError] = useState<string>();
  const listRef = useRef<FlatList>(null);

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

  const sendMessage = useCallback(async () => {
    if (!input.trim() || loading) return;

    const userMessage = input.trim();
    setInput("");
    setError(undefined);
    setLoading(true);
    setMessages((prev) => [
      ...prev,
      { role: "user", content: userMessage },
      { role: "assistant", content: "" },
    ]);

    try {
      const api = await createAuthenticatedClient();
      let fullContent = "";
      for await (const chunk of api.streamChat({
        message: userMessage,
        presetId: selectedPresetId || undefined,
        devMode,
      })) {
        fullContent += chunk;
        setMessages((prev) => {
          const updated = [...prev];
          updated[updated.length - 1] = {
            role: "assistant",
            content: fullContent,
          };
          return updated;
        });

        const match = fullContent.match(/\/agent\/([a-f0-9]+)/);
        if (match) {
          router.push(`/agent/${match[1]}`);
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to send");
      setMessages((prev) => prev.slice(0, -2));
    } finally {
      setLoading(false);
    }
  }, [input, loading, selectedPresetId, devMode]);

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={90}
    >
      <View style={styles.devRow}>
        <Text style={styles.devLabel}>Dev mode</Text>
        <Switch
          value={devMode}
          onValueChange={setDevMode}
          trackColor={{ true: colors.accent }}
        />
      </View>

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
          <Text style={styles.empty}>Ask anything or enable dev mode.</Text>
        }
        renderItem={({ item, index }) => (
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
        )}
      />

      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          value={input}
          onChangeText={setInput}
          placeholder="Type your message..."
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
            <Text style={styles.sendText}>Send</Text>
          )}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  devRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  devLabel: { color: colors.muted, fontSize: 13 },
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
