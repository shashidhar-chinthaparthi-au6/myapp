"use client";

import { createApiClient, isUsageLimitError } from "@myapp/shared";
import type {
  ChatAttachmentRef,
  FinanceAdviceResponse,
  FinanceAnalysisReport,
  FinanceChatTurn,
  UsageLimitExceededDetails,
} from "@myapp/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import { UsageLimitModal } from "./usage-limit-modal";
import { FinanceAnalysisView } from "./finance-analysis-view";
import { FinanceMonthlyPlanTable } from "./finance-monthly-plan-table";
import { FinanceReportVersionCard } from "./finance-report-version-card";
import { SuggestedGoalsBar } from "./finance-goals-panel";
import {
  ChatAttachmentList,
  PendingAttachmentChips,
} from "./chat-attachments";

const api = createApiClient("");
const MAX_ATTACHMENTS = 5;

interface FinanceAdvicePanelProps {
  reportId?: string;
  reportAnalysis?: FinanceAdviceResponse;
  currency?: string;
  defaultOpen?: boolean;
  embedded?: boolean;
  /** Report tab: versions + chat + save-new-version in one thread */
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
  const [usageLimit, setUsageLimit] = useState<UsageLimitExceededDetails | null>(
    null
  );
  const [error, setError] = useState<string>();
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadVersions = useCallback(async (rootOrAnyId: string) => {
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

    let cancelled = false;
    (async () => {
      try {
        const tasks: Promise<unknown>[] = [
          api.getFinanceConversation(reportId).then((conversation) => {
            if (!cancelled) setHistory(conversation.messages);
          }),
        ];
        if (integratedReportChat) {
          tasks.push(
            loadVersions(reportId).catch(() => {
              if (!cancelled) setVersions([]);
            })
          );
        }
        await Promise.all(tasks);
      } catch {
        if (!cancelled) setHistory([]);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [reportId, reportAnalysis, integratedReportChat, loadVersions]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [history, versions, loading, revising]);

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files?.length) return;

    setUploading(true);
    setError(undefined);
    try {
      const next = [...pendingAttachments];
      for (const file of Array.from(files)) {
        if (next.length >= MAX_ATTACHMENTS) break;
        const { attachment } = await api.uploadChatAttachment(
          file,
          "finances"
        );
        next.push(attachment);
      }
      setPendingAttachments(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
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
    setError(undefined);

    try {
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
      if (res.type === "advice" || res.type === "analysis") {
        setLatestAdvice(res);
      }
      onDataChanged?.();
      if (res.suggestedGoals?.length) onGoalsChanged?.();
      if (reportId) onConversationChanged?.();
    } catch (e) {
      if (isUsageLimitError(e)) {
        setUsageLimit(e.details);
        setHistory([
          ...nextHistory,
          {
            role: "assistant",
            content: "Monthly usage limit reached. See popup for details.",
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

  async function saveNewVersionFromChat() {
    if (!reportId || !versions.length) return;
    const latest = versions[versions.length - 1];
    setRevising(true);
    setError(undefined);
    try {
      await api.reviseFinanceAnalysisReport(latest.id);
      await loadVersions(reportId);
      onVersionsChanged?.();
      onConversationChanged?.();
    } catch (e) {
      if (isUsageLimitError(e)) {
        setUsageLimit(e.details);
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
          <div className="mb-3 max-h-96 overflow-y-auto">
            <FinanceAnalysisView analysis={latestAdvice} compact />
          </div>
        )}

      {!integratedReportChat && latestAdvice?.suggestedGoals?.length ? (
        <SuggestedGoalsBar
          goals={latestAdvice.suggestedGoals}
          currency={currency}
          sourceReportId={reportId}
          onSaved={onGoalsChanged}
        />
      ) : null}

      <div
        ref={scrollRef}
        className={`mb-3 space-y-3 overflow-y-auto rounded-lg border border-[var(--border)] bg-[var(--background)] p-3 ${
          integratedReportChat ? "max-h-[min(70vh,560px)]" : embedded ? "max-h-56" : "max-h-40"
        }`}
      >
        {integratedReportChat && versions.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-medium text-[var(--muted)]">
              Saved plans (older versions kept)
            </p>
            {versions.map((version, index) => (
              <FinanceReportVersionCard
                key={version.id}
                report={version}
                isLatest={index === versions.length - 1}
              />
            ))}
          </div>
        )}

        {integratedReportChat && versions.length > 0 && history.length > 0 && (
          <p className="border-t border-[var(--border)] pt-3 text-xs font-medium text-[var(--muted)]">
            Discussion
          </p>
        )}

        {history.length === 0 && !integratedReportChat && (
          <p className="text-sm text-[var(--muted)]">
            {reportId
              ? "Ask follow-up questions about this report, clarify priorities, or save goals to track."
              : "Ask about debt payoff, investing, budgeting, or attach statements."}
          </p>
        )}

        {history.length === 0 && integratedReportChat && (
          <p className="text-sm text-[var(--muted)]">
            Discuss changes below (e.g. mandatory car EMIs, debt payoff order).
            When ready, save a new version — older plans stay visible above.
          </p>
        )}

        {history.map((turn, i) => (
          <div
            key={i}
            className={`text-sm ${
              turn.role === "user"
                ? "ml-6 text-right text-[var(--foreground)]"
                : "mr-6 text-[var(--muted)]"
            }`}
          >
            <span
              className={`inline-block rounded-lg px-3 py-2 ${
                turn.role === "user"
                  ? "bg-emerald-600/20 text-[var(--foreground)]"
                  : "bg-[var(--surface)]"
              }`}
            >
              {turn.content}
            </span>
            {turn.role === "assistant" && turn.monthlyPlan?.length ? (
              <div className="mt-2 text-left">
                <FinanceMonthlyPlanTable
                  rows={turn.monthlyPlan}
                  currency={currency}
                  compact
                />
              </div>
            ) : null}
            {turn.attachments?.length ? (
              <ChatAttachmentList
                attachments={turn.attachments}
                align={turn.role === "user" ? "end" : "start"}
              />
            ) : null}
          </div>
        ))}

        {(loading || revising) && (
          <p className="text-sm text-[var(--muted)]">
            {revising ? "Saving new report version…" : "Analyzing…"}
          </p>
        )}
      </div>

      {error && <p className="mb-2 text-xs text-red-300">{error}</p>}

      {integratedReportChat && (
        <button
          type="button"
          onClick={saveNewVersionFromChat}
          disabled={revising || loading || !hasUserChat}
          className="mb-3 w-full rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2.5 text-sm font-medium text-emerald-200 disabled:opacity-50"
          title={
            hasUserChat
              ? undefined
              : "Chat first, then save a new version from the discussion"
          }
        >
          {revising
            ? "Saving new version…"
            : `Save new plan as v${(versions[versions.length - 1]?.version ?? 1) + 1}`}
        </button>
      )}

      <PendingAttachmentChips
        attachments={pendingAttachments}
        uploading={uploading}
        onRemove={(id) =>
          setPendingAttachments((prev) => prev.filter((a) => a.id !== id))
        }
      />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="flex gap-2"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.txt,.md,.csv,.json,.png,.jpg,.jpeg,.webp,.gif,text/*,application/pdf,application/json"
          multiple
          className="hidden"
          onChange={handleFileSelect}
        />
        <button
          type="button"
          disabled={
            loading ||
            revising ||
            uploading ||
            pendingAttachments.length >= MAX_ATTACHMENTS
          }
          onClick={() => fileInputRef.current?.click()}
          className="shrink-0 rounded-lg border border-[var(--border)] px-3 py-2.5 text-sm disabled:opacity-50"
          title="Attach document"
        >
          📎
        </button>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            integratedReportChat
              ? "Ask about your plan, constraints, or request a table…"
              : reportId
                ? "What are you trying to achieve financially?"
                : "Ask or attach a statement..."
          }
          disabled={loading || revising}
          className="min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
        />
        <button
          type="submit"
          disabled={!canSend}
          className="shrink-0 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
        >
          Send
        </button>
      </form>
    </>
  );

  if (embedded) {
    return (
      <>
        <UsageLimitModal
          details={usageLimit}
          onClose={() => setUsageLimit(null)}
        />
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
          {panelTitle ? <h3 className="mb-3 font-medium">{panelTitle}</h3> : null}
          {panelBody}
        </div>
      </>
    );
  }

  return (
    <>
      <UsageLimitModal
        details={usageLimit}
        onClose={() => setUsageLimit(null)}
      />
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border)] bg-[var(--surface)] shadow-[0_-8px_30px_rgba(0,0,0,0.35)]">
        <div className="mx-auto max-w-4xl">
          <button
            type="button"
            onClick={() => setOpen(!open)}
            className="flex w-full items-center justify-between px-4 py-2 text-sm text-[var(--muted)] hover:text-white"
          >
            <span className="font-medium text-[var(--foreground)]">
              {panelTitle ?? "Finance chat"}
            </span>
            <span>{open ? "Hide" : "Show"}</span>
          </button>

          {open && (
            <div className="border-t border-[var(--border)] px-4 pb-4 pt-3">
              {panelBody}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
