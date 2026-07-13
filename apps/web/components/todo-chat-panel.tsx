"use client";

import { createApiClient, isUsageLimitError } from "@myapp/shared";
import type {
  ChatAttachmentRef,
  TodoCategory,
  TodoChatResponse,
  TodoChatTurn,
  UsageLimitExceededDetails,
} from "@myapp/shared";
import { useEffect, useRef, useState } from "react";
import { UsageLimitModal } from "./usage-limit-modal";
import {
  ChatAttachmentList,
  PendingAttachmentChips,
} from "./chat-attachments";

const api = createApiClient("");
const MAX_ATTACHMENTS = 5;

interface TodoChatPanelProps {
  category: TodoCategory;
  onTodoCreated?: () => void;
}

export function TodoChatPanel({ category, onTodoCreated }: TodoChatPanelProps) {
  const [open, setOpen] = useState(true);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [pendingAttachments, setPendingAttachments] = useState<
    ChatAttachmentRef[]
  >([]);
  const [history, setHistory] = useState<TodoChatTurn[]>([]);
  const [mcq, setMcq] = useState<TodoChatResponse["mcq"]>();
  const [usageLimit, setUsageLimit] = useState<UsageLimitExceededDetails | null>(
    null
  );
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string>();

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [history, mcq, loading]);

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files?.length) return;

    setUploading(true);
    try {
      const next = [...pendingAttachments];
      for (const file of Array.from(files)) {
        if (next.length >= MAX_ATTACHMENTS) break;
        const { attachment } = await api.uploadChatAttachment(file, "todos");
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

  async function send(message: string, mcqAnswer?: { field: string; value: string }) {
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
    setError(undefined);

    try {
      const res = await api.chatTodos({
        message: text,
        category,
        history: history,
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

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    send(input);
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
    <>
      <UsageLimitModal
        details={usageLimit}
        onClose={() => setUsageLimit(null)}
      />
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border)] bg-[var(--surface)] shadow-[0_-8px_30px_rgba(0,0,0,0.35)]">
      <div className="mx-auto max-w-3xl">
        <button
          type="button"
          onClick={() => setOpen(!open)}
          className="flex w-full items-center justify-between px-4 py-2 text-sm text-[var(--muted)] hover:text-white"
        >
          <span className="font-medium text-[var(--foreground)]">
            AI task assistant
          </span>
          <span>{open ? "Hide" : "Show"}</span>
        </button>

        {open && (
          <div className="border-t border-[var(--border)] px-4 pb-4 pt-3">
            <div
              ref={scrollRef}
              className="mb-3 max-h-52 space-y-2 overflow-y-auto rounded-lg border border-[var(--border)] bg-[var(--background)] p-3"
            >
              {history.length === 0 && (
                <p className="text-sm text-[var(--muted)]">
                  Describe a task, paste a list, or attach a document — the AI
                  reads attachments and can create tasks from them.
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
                        ? "bg-[var(--accent)]/20 text-[var(--foreground)]"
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

            {mcq && (
              <div className="mb-3 rounded-lg border border-[var(--border)] bg-[var(--background)] p-3">
                <p className="mb-2 text-sm font-medium">{mcq.question}</p>
                <div className="flex flex-wrap gap-2">
                  {mcq.options.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={loading}
                      onClick={() => handleMcq(opt.id, opt.label)}
                      className="rounded-full border border-[var(--border)] px-3 py-1.5 text-xs hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-50"
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {error && (
              <p className="mb-2 text-xs text-red-300">{error}</p>
            )}

            <PendingAttachmentChips
              attachments={pendingAttachments}
              uploading={uploading}
              onRemove={(id) =>
                setPendingAttachments((prev) => prev.filter((a) => a.id !== id))
              }
            />

            <form onSubmit={handleSubmit} className="flex gap-2">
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
                disabled={loading || uploading || pendingAttachments.length >= MAX_ATTACHMENTS}
                onClick={() => fileInputRef.current?.click()}
                className="shrink-0 rounded-lg border border-[var(--border)] px-3 py-2.5 text-sm disabled:opacity-50"
                title="Attach document"
              >
                📎
              </button>
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Describe a task or attach a document..."
                disabled={loading}
                className="min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
              />
              <button
                type="submit"
                disabled={!canSend}
                className="shrink-0 rounded-lg bg-[var(--accent)] px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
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
