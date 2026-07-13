"use client";

import { createApiClient, isUsageLimitError } from "@myapp/shared";
import type {
  ChatAttachmentRef,
  HealthAdviceResponse,
  HealthChatTurn,
  UsageLimitExceededDetails,
} from "@myapp/shared";
import { useEffect, useRef, useState } from "react";
import { UsageLimitModal } from "./usage-limit-modal";
import { HealthAnalysisView } from "./health-analysis-view";
import {
  ChatAttachmentList,
  PendingAttachmentChips,
} from "./chat-attachments";

const api = createApiClient("");
const MAX_ATTACHMENTS = 5;

export function HealthAdvicePanel({
  defaultOpen = true,
  onDataChanged,
}: {
  defaultOpen?: boolean;
  onDataChanged?: () => void;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [pendingAttachments, setPendingAttachments] = useState<
    ChatAttachmentRef[]
  >([]);
  const [history, setHistory] = useState<HealthChatTurn[]>([]);
  const [latestAdvice, setLatestAdvice] = useState<HealthAdviceResponse>();
  const [usageLimit, setUsageLimit] = useState<UsageLimitExceededDetails | null>(
    null
  );
  const [error, setError] = useState<string>();
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setOpen(defaultOpen);
  }, [defaultOpen]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [history, loading]);

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files?.length) return;

    setUploading(true);
    setError(undefined);
    try {
      const next = [...pendingAttachments];
      for (const file of Array.from(files)) {
        if (next.length >= MAX_ATTACHMENTS) break;
        const { attachment } = await api.uploadChatAttachment(file, "health");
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
    if ((!trimmed && attachments.length === 0) || loading) return;

    const text =
      trimmed ||
      (attachments.length === 1
        ? "Please review the attached document."
        : "Please review the attached documents.");

    const userTurn: HealthChatTurn = {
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
      const res = await api.chatHealth({
        message: text,
        history,
        attachmentIds: attachments.map((a) => a.id),
      });

      setHistory([...nextHistory, { role: "assistant", content: res.message }]);
      if (res.type === "advice" || res.type === "analysis") {
        setLatestAdvice(res);
      }
      onDataChanged?.();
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

  const canSend =
    !loading &&
    !uploading &&
    (input.trim().length > 0 || pendingAttachments.length > 0);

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
              Health chat
            </span>
            <span>{open ? "Hide" : "Show"}</span>
          </button>

          {open && (
            <div className="border-t border-[var(--border)] px-4 pb-4 pt-3">
              {latestAdvice &&
                (latestAdvice.type === "analysis" ||
                  latestAdvice.type === "advice") && (
                  <div className="mb-3 max-h-72 overflow-y-auto">
                    <HealthAnalysisView analysis={latestAdvice} compact />
                  </div>
                )}

              <div
                ref={scrollRef}
                className="mb-3 max-h-40 space-y-3 overflow-y-auto rounded-lg border border-[var(--border)] bg-[var(--background)] p-3"
              >
                {history.length === 0 && (
                  <p className="text-sm text-[var(--muted)]">
                    Ask about medications, appointments, vitals, or attach lab
                    reports. Not a substitute for professional medical advice.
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
                          ? "bg-sky-500/20 text-[var(--foreground)]"
                          : "bg-[var(--surface)]"
                      }`}
                    >
                      {turn.content}
                    </span>
                    {turn.attachments?.length ? (
                      <ChatAttachmentList
                        attachments={turn.attachments}
                        align={turn.role === "user" ? "end" : "start"}
                      />
                    ) : null}
                  </div>
                ))}
                {loading && (
                  <p className="text-sm text-[var(--muted)]">Thinking...</p>
                )}
              </div>

              {error && <p className="mb-2 text-xs text-red-300">{error}</p>}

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
                  placeholder="Ask about your health data..."
                  disabled={loading}
                  className="min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2.5 text-sm outline-none focus:border-sky-500"
                />
                <button
                  type="submit"
                  disabled={!canSend}
                  className="shrink-0 rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
                >
                  Send
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
