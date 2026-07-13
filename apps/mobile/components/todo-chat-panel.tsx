import { createAuthenticatedClient, getStoredToken } from "@/lib/auth";
import { isUsageLimitError } from "@myapp/shared";
import type {
  ChatAttachmentRef,
  TodoCategory,
  TodoChatResponse,
  TodoChatTurn,
} from "@myapp/shared";
import { colors, spacing } from "@/lib/theme";
import * as DocumentPicker from "expo-document-picker";
import { useRouter, type Href } from "expo-router";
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
import {
  ChatAttachmentList,
  PendingAttachmentChips,
} from "./chat-attachments";

const MAX_ATTACHMENTS = 5;

interface TodoChatPanelProps {
  category: TodoCategory;
  onTodoCreated?: () => void;
}

export function TodoChatPanel({ category, onTodoCreated }: TodoChatPanelProps) {
  const router = useRouter();
  const [open, setOpen] = useState(true);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [pendingAttachments, setPendingAttachments] = useState<
    ChatAttachmentRef[]
  >([]);
  const [history, setHistory] = useState<TodoChatTurn[]>([]);
  const [mcq, setMcq] = useState<TodoChatResponse["mcq"]>();
  const getAttachmentUrlRef = useRef<(id: string) => string>(
    (id) => `/api/chat/attachments/${id}`
  );
  const scrollRef = useRef<ScrollView>(null);

  const getAttachmentUrl = useCallback(
    (id: string) => getAttachmentUrlRef.current(id),
    []
  );

  useEffect(() => {
    scrollRef.current?.scrollToEnd({ animated: true });
  }, [history, mcq, loading]);

  async function pickAttachment() {
    if (pendingAttachments.length >= MAX_ATTACHMENTS) return;

    const result = await DocumentPicker.getDocumentAsync({
      copyToCacheDirectory: true,
      multiple: true,
      type: [
        "application/pdf",
        "text/*",
        "application/json",
        "image/*",
      ],
    });

    if (result.canceled) return;

    setUploading(true);
    try {
      const api = await createAuthenticatedClient();
      getAttachmentUrlRef.current = (id) => api.getChatAttachmentUrl(id);
      const next = [...pendingAttachments];

      for (const asset of result.assets) {
        if (next.length >= MAX_ATTACHMENTS) break;
        const { attachment } = await api.uploadChatAttachment(
          {
            uri: asset.uri,
            name: asset.name,
            type: asset.mimeType ?? "application/octet-stream",
          },
          "todos"
        );
        next.push(attachment);
      }
      setPendingAttachments(next);
    } catch (e) {
      Alert.alert("Upload failed", e instanceof Error ? e.message : "Error");
    } finally {
      setUploading(false);
    }
  }

  async function send(
    message: string,
    mcqAnswer?: { field: string; value: string }
  ) {
    const trimmed = message.trim();
    const attachments = pendingAttachments;
    if ((!trimmed && attachments.length === 0) || loading) return;

    const text =
      trimmed ||
      (attachments.length === 1
        ? "Please review the attached document."
        : "Please review the attached documents.");

    const userTurn: TodoChatTurn = {
      role: "user",
      content: text,
      attachments: attachments.length ? attachments : undefined,
    };
    const nextHistory = [...history, userTurn];
    setHistory(nextHistory);
    setInput("");
    setPendingAttachments([]);
    setMcq(undefined);
    setLoading(true);

    try {
      const api = await createAuthenticatedClient();
      getAttachmentUrlRef.current = (id) => api.getChatAttachmentUrl(id);

      const res = await api.chatTodos({
        message: text,
        category,
        history,
        attachmentIds: attachments.map((a) => a.id),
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
      if (isUsageLimitError(e)) {
        Alert.alert(
          "Usage limit reached",
          `${e.message}\n\nTokens: ${e.details.usedTokens.toLocaleString()} / ${e.details.limitTokens.toLocaleString()}\nResets: ${new Date(e.details.resetsAt).toLocaleDateString()}`,
          [
            { text: "Dismiss", style: "cancel" },
            {
              text: "View usage",
              onPress: () => router.push("/ai-usage" as Href),
            },
          ]
        );
        setHistory([
          ...nextHistory,
          {
            role: "assistant",
            content: "Monthly usage limit reached.",
          },
        ]);
      } else {
        setHistory([
          ...nextHistory,
          {
            role: "assistant",
            content: e instanceof Error ? e.message : "Something went wrong",
          },
        ]);
      }
    } finally {
      setLoading(false);
    }
  }

  function handleMcq(optionId: string, label: string) {
    if (!mcq) return;
    send(label, { field: mcq.field, value: optionId });
  }

  const canSend =
    !loading &&
    !uploading &&
    (input.trim().length > 0 || pendingAttachments.length > 0);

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
                Describe a task, paste a list, or attach a document — the AI
                reads attachments and can create tasks from them.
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
                {turn.attachments?.length ? (
                  <ChatAttachmentList
                    attachments={turn.attachments}
                    align={turn.role === "user" ? "end" : "start"}
                    onOpen={async (id) => {
                      try {
                        const token = await getStoredToken();
                        const res = await fetch(getAttachmentUrl(id), {
                          headers: token
                            ? { Authorization: `Bearer ${token}` }
                            : {},
                        });
                        if (!res.ok) throw new Error("Could not open attachment");
                        Alert.alert(
                          "Attachment",
                          "File is available on the server for this chat session."
                        );
                      } catch (e) {
                        Alert.alert(
                          "Error",
                          e instanceof Error ? e.message : "Could not open"
                        );
                      }
                    }}
                  />
                ) : null}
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

          <PendingAttachmentChips
            attachments={pendingAttachments}
            uploading={uploading}
            onRemove={(id) =>
              setPendingAttachments((prev) => prev.filter((a) => a.id !== id))
            }
          />

          <View style={styles.inputRow}>
            <Pressable
              style={[
                styles.attachBtn,
                (loading ||
                  uploading ||
                  pendingAttachments.length >= MAX_ATTACHMENTS) &&
                  styles.disabled,
              ]}
              onPress={pickAttachment}
              disabled={
                loading ||
                uploading ||
                pendingAttachments.length >= MAX_ATTACHMENTS
              }
            >
              <Text style={styles.attachBtnText}>📎</Text>
            </Pressable>
            <TextInput
              style={styles.input}
              value={input}
              onChangeText={setInput}
              placeholder="Describe a task or attach a document..."
              placeholderTextColor={colors.muted}
              editable={!loading}
            />
            <Pressable
              style={[styles.sendBtn, !canSend && styles.disabled]}
              onPress={() => send(input)}
              disabled={!canSend}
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
  attachBtn: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: spacing.sm,
    minHeight: 44,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: colors.background,
  },
  attachBtnText: { fontSize: 16 },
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
