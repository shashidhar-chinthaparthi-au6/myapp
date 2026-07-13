import { createAuthenticatedClient, getStoredToken } from "@/lib/auth";
import { isUsageLimitError } from "@myapp/shared";
import type {
  ChatAttachmentRef,
  FinanceAdviceResponse,
  FinanceAnalysisReport,
  FinanceChatTurn,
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
import { FinanceAnalysisView } from "./finance-analysis-view";
import { FinanceMonthlyPlanTable } from "./finance-monthly-plan-table";
import { FinanceReportVersionCard } from "./finance-report-version-card";
import { SuggestedGoalsBar } from "./finance-goals-panel";

const MAX_ATTACHMENTS = 5;

interface FinanceAdvicePanelProps {
  reportId?: string;
  reportAnalysis?: FinanceAdviceResponse;
  currency?: string;
  defaultOpen?: boolean;
  embedded?: boolean;
  integratedReportChat?: boolean;
  hideAnalysis?: boolean;
  onDataChanged?: () => void;
  onGoalsChanged?: () => void;
  onConversationChanged?: () => void;
  onVersionsChanged?: () => void;
}

export function FinanceAdvicePanel({
  reportId,
  reportAnalysis,
  currency = "INR",
  defaultOpen = true,
  embedded = false,
  integratedReportChat = false,
  hideAnalysis = false,
  onDataChanged,
  onGoalsChanged,
  onConversationChanged,
  onVersionsChanged,
}: FinanceAdvicePanelProps) {
  const router = useRouter();
  const [open, setOpen] = useState(defaultOpen);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [revising, setRevising] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [pendingAttachments, setPendingAttachments] = useState<
    ChatAttachmentRef[]
  >([]);
  const [history, setHistory] = useState<FinanceChatTurn[]>([]);
  const [versions, setVersions] = useState<FinanceAnalysisReport[]>([]);
  const [latestAdvice, setLatestAdvice] = useState<FinanceAdviceResponse>();
  const [error, setError] = useState<string>();
  const getAttachmentUrlRef = useRef<(id: string) => string>(
    (id) => `/api/chat/attachments/${id}`
  );
  const scrollRef = useRef<ScrollView>(null);

  const getAttachmentUrl = useCallback(
    (id: string) => getAttachmentUrlRef.current(id),
    []
  );

  const loadVersions = useCallback(async (rootOrAnyId: string) => {
    const api = await createAuthenticatedClient();
    const summaries = await api.getFinanceAnalysisReportVersions(rootOrAnyId);
    const full = await Promise.all(
      summaries.map((summary) => api.getFinanceAnalysisReport(summary.id))
    );
    full.sort((a, b) => a.version - b.version);
    setVersions(full);
    return full;
  }, []);

  useEffect(() => {
    setOpen(defaultOpen);
  }, [defaultOpen]);

  useEffect(() => {
    if (!reportId) {
      setHistory([]);
      setVersions([]);
      setLatestAdvice(undefined);
      return;
    }

    setHistory([]);
    setInput("");
    setPendingAttachments([]);
    setLatestAdvice(reportAnalysis);

    (async () => {
      try {
        const api = await createAuthenticatedClient();
        const conversation = await api.getFinanceConversation(reportId);
        setHistory(conversation.messages);
        if (integratedReportChat) {
          await loadVersions(reportId);
        }
      } catch {
        setHistory([]);
      }
    })();
  }, [reportId, reportAnalysis, integratedReportChat, loadVersions]);

  useEffect(() => {
    scrollRef.current?.scrollToEnd({ animated: true });
  }, [history, versions, loading, revising]);

  async function pickAttachment() {
    if (pendingAttachments.length >= MAX_ATTACHMENTS) return;

    const result = await DocumentPicker.getDocumentAsync({
      copyToCacheDirectory: true,
      multiple: true,
      type: ["application/pdf", "text/*", "application/json", "image/*"],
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
          "finances"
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

  async function send(message: string) {
    const trimmed = message.trim();
    const attachments = pendingAttachments;
    if ((!trimmed && attachments.length === 0) || loading || revising) return;

    const text =
      trimmed ||
      (attachments.length === 1
        ? "Please review the attached document."
        : "Please review the attached documents.");

    const userTurn: FinanceChatTurn = {
      role: "user",
      content: text,
      attachments: attachments.length ? attachments : undefined,
    };
    const nextHistory = [...history, userTurn];
    setHistory(nextHistory);
    setInput("");
    setPendingAttachments([]);
    setLoading(true);

    try {
      const api = await createAuthenticatedClient();
      getAttachmentUrlRef.current = (id) => api.getChatAttachmentUrl(id);

      const res = await api.chatFinances({
        message: text,
        history,
        attachmentIds: attachments.map((a) => a.id),
        reportId,
      });
      setHistory([
        ...nextHistory,
        {
          role: "assistant",
          content: res.message,
          monthlyPlan: res.monthlyPlan,
        },
      ]);
      if (res.type === "advice" || res.type === "analysis") setLatestAdvice(res);
      if (res.monthlyPlan?.length) {
        /* shown inline in history */
      }
      if (res.suggestedGoals?.length) onGoalsChanged?.();
      if (reportId) onConversationChanged?.();
      onDataChanged?.();
    } catch (e) {
      if (isUsageLimitError(e)) {
        Alert.alert(
          "Usage limit reached",
          `${e.message}\n\nTokens: ${e.details.usedTokens.toLocaleString()} / ${e.details.limitTokens.toLocaleString()}`,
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

  async function openAttachment(id: string) {
    try {
      const token = await getStoredToken();
      const url = getAttachmentUrl(id);
      const res = await fetch(url, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) {
        throw new Error("Could not open attachment");
      }
      Alert.alert("Attachment saved", "File downloaded to your session cache.");
    } catch (e) {
      Alert.alert(
        "Open attachment",
        e instanceof Error ? e.message : "Could not open file"
      );
    }
  }

  async function saveNewVersionFromChat() {
    if (!reportId || !versions.length) return;
    const latest = versions[versions.length - 1];
    setRevising(true);
    setError(undefined);
    try {
      const api = await createAuthenticatedClient();
      await api.reviseFinanceAnalysisReport(latest.id);
      await loadVersions(reportId);
      onVersionsChanged?.();
      onConversationChanged?.();
    } catch (e) {
      if (isUsageLimitError(e)) {
        Alert.alert("Usage limit reached", e.message);
      } else {
        setError(e instanceof Error ? e.message : "Failed to save new version");
      }
    } finally {
      setRevising(false);
    }
  }

  const hasUserChat = history.some((turn) => turn.role === "user");
  const canSend =
    !loading &&
    !revising &&
    !uploading &&
    (input.trim().length > 0 || pendingAttachments.length > 0);

  const panelTitle = integratedReportChat
    ? null
    : reportId
      ? "Report chat"
      : "Finance chat";

  const panelBody = (
    <>
      {!integratedReportChat &&
        !hideAnalysis &&
        latestAdvice &&
        (latestAdvice.type === "analysis" ||
          latestAdvice.type === "advice") && (
          <View style={styles.analysisWrap}>
            <FinanceAnalysisView analysis={latestAdvice} />
          </View>
        )}

      {!integratedReportChat && latestAdvice?.suggestedGoals?.length ? (
        <SuggestedGoalsBar
          goals={latestAdvice.suggestedGoals}
          currency={currency}
          sourceReportId={reportId}
          onSaved={onGoalsChanged}
        />
      ) : null}

      <ScrollView
        ref={scrollRef}
        style={[
          styles.messages,
          embedded && styles.messagesEmbedded,
          integratedReportChat && styles.messagesIntegrated,
        ]}
        nestedScrollEnabled
      >
        {integratedReportChat && versions.length > 0 && (
          <View style={styles.versionsBlock}>
            <Text style={styles.versionsLabel}>
              Saved plans (older versions kept)
            </Text>
            {versions.map((version, index) => (
              <FinanceReportVersionCard
                key={version.id}
                report={version}
                isLatest={index === versions.length - 1}
              />
            ))}
          </View>
        )}

        {integratedReportChat && versions.length > 0 && history.length > 0 && (
          <Text style={styles.discussionLabel}>Discussion</Text>
        )}

        {history.length === 0 && !integratedReportChat && (
          <Text style={styles.hint}>
            {reportId
              ? "Ask follow-up questions about this report or save goals to track."
              : "Ask about budgeting, debt, or investing."}
          </Text>
        )}

        {history.length === 0 && integratedReportChat && (
          <Text style={styles.hint}>
            Discuss changes below. When ready, save a new version — older plans
            stay visible above.
          </Text>
        )}
        {history.map((turn, i) => (
          <View
            key={i}
            style={
              turn.role === "user"
                ? styles.bubbleWrapUser
                : styles.bubbleWrapBot
            }
          >
            <Text
              style={[
                styles.bubble,
                turn.role === "user" ? styles.bubbleUser : styles.bubbleBot,
              ]}
            >
              {turn.content}
            </Text>
            {turn.role === "assistant" && turn.monthlyPlan?.length ? (
              <FinanceMonthlyPlanTable
                rows={turn.monthlyPlan}
                currency={currency}
              />
            ) : null}
            {turn.attachments?.length ? (
              <ChatAttachmentList
                attachments={turn.attachments}
                align={turn.role === "user" ? "end" : "start"}
                onOpen={openAttachment}
              />
            ) : null}
          </View>
        ))}
        {loading && <Text style={styles.hint}>Analyzing...</Text>}
        {revising && <Text style={styles.hint}>Saving new report version…</Text>}
      </ScrollView>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      {integratedReportChat && (
        <Pressable
          style={[
            styles.saveVersionBtn,
            (revising || loading || !hasUserChat) && styles.disabled,
          ]}
          onPress={saveNewVersionFromChat}
          disabled={revising || loading || !hasUserChat}
        >
          {revising ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Text style={styles.saveVersionBtnText}>
              Save new plan as v{(versions[versions.length - 1]?.version ?? 1) + 1}
            </Text>
          )}
        </Pressable>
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
              revising ||
              uploading ||
              pendingAttachments.length >= MAX_ATTACHMENTS) &&
              styles.disabled,
          ]}
          onPress={pickAttachment}
          disabled={
            loading ||
            revising ||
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
          placeholder={
            integratedReportChat
              ? "Ask about your plan or request a table…"
              : reportId
                ? "What are you trying to achieve?"
                : "Ask or attach a statement..."
          }
          placeholderTextColor={colors.muted}
          editable={!loading && !revising}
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
    </>
  );

  if (embedded) {
    return (
      <View style={styles.embeddedPanel}>
        {panelTitle ? (
          <Text style={styles.embeddedTitle}>{panelTitle}</Text>
        ) : null}
        {panelBody}
      </View>
    );
  }

  return (
    <View style={styles.panel}>
      <Pressable style={styles.header} onPress={() => setOpen(!open)}>
        <Text style={styles.headerTitle}>{panelTitle ?? "Finance chat"}</Text>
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
  analysisWrap: {
    maxHeight: 280,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: "rgba(16,185,129,0.25)",
    borderRadius: 8,
    padding: spacing.sm,
    backgroundColor: "rgba(16,185,129,0.06)",
  },
  adviceBox: {
    borderWidth: 1,
    borderColor: "rgba(16,185,129,0.3)",
    backgroundColor: "rgba(16,185,129,0.08)",
    borderRadius: 8,
    padding: spacing.sm,
    gap: 4,
  },
  adviceSummary: { color: colors.foreground, fontSize: 13 },
  adviceItem: { color: colors.muted, fontSize: 12, lineHeight: 18 },
  messages: { maxHeight: 120 },
  messagesEmbedded: { maxHeight: 220 },
  messagesIntegrated: { maxHeight: 420 },
  versionsBlock: { gap: spacing.sm, marginBottom: spacing.sm },
  versionsLabel: { color: colors.muted, fontSize: 11, fontWeight: "600" },
  discussionLabel: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "600",
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
    marginBottom: spacing.sm,
  },
  saveVersionBtn: {
    backgroundColor: "rgba(16,185,129,0.15)",
    borderWidth: 1,
    borderColor: "rgba(16,185,129,0.4)",
    borderRadius: 8,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    alignItems: "center",
    minHeight: 44,
    justifyContent: "center",
  },
  saveVersionBtnText: { color: "#6ee7b7", fontWeight: "600", fontSize: 13 },
  errorText: { color: "#fca5a5", fontSize: 12, marginBottom: spacing.sm },
  embeddedPanel: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.surface,
    padding: spacing.md,
    gap: spacing.sm,
  },
  embeddedTitle: {
    color: colors.foreground,
    fontWeight: "600",
    fontSize: 15,
  },
  hint: { color: colors.muted, fontSize: 12 },
  bubbleWrapUser: { alignSelf: "flex-end", maxWidth: "90%" },
  bubbleWrapBot: { alignSelf: "flex-start", maxWidth: "90%" },
  bubble: {
    fontSize: 13,
    marginBottom: 4,
    padding: spacing.sm,
    borderRadius: 8,
  },
  bubbleUser: {
    backgroundColor: "rgba(16,185,129,0.2)",
    color: colors.foreground,
  },
  bubbleBot: {
    backgroundColor: colors.background,
    color: colors.muted,
  },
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
    backgroundColor: "#059669",
    borderRadius: 8,
    paddingHorizontal: spacing.md,
    justifyContent: "center",
    minHeight: 44,
  },
  sendBtnText: { color: "#fff", fontWeight: "600" },
  disabled: { opacity: 0.5 },
});
