"use client";

import { createApiClient, isUsageLimitError } from "@myapp/shared";
import type {
  ChatAttachmentRef,
  DietChatTurn,
  DietSuggestedFood,
  UsageLimitExceededDetails,
} from "@myapp/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import { UsageLimitModal } from "./usage-limit-modal";
import {
  ChatAttachmentList,
  PendingAttachmentChips,
} from "./chat-attachments";

const api = createApiClient("");
const MAX_ATTACHMENTS = 3;

export function DietChatPanel({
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
  const [history, setHistory] = useState<DietChatTurn[]>([]);
  const [usageLimit, setUsageLimit] = useState<UsageLimitExceededDetails | null>(
    null
  );
  const [error, setError] = useState<string>();
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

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
  }, []);

  useEffect(() => {
    loadConversation();
  }, [loadConversation]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [history, loading, open]);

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

  async function send(message: string) {
    const trimmed = message.trim();
    const attachments = pendingAttachments;
    if ((!trimmed && attachments.length === 0) || loading) return;

    const text =
      trimmed ||
      (attachments.length === 1
        ? "Please review this food photo."
        : "Please review these attachments.");

    const userTurn: DietChatTurn = {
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
      const res = await api.chatDiet({
        message: text,
        history,
        attachmentIds: attachments.map((a) => a.id),
      });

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
        setUsageLimit(e.details);
      } else {
        setError(e instanceof Error ? e.message : "Chat failed");
      }
    } finally {
      setLoading(false);
    }
  }

  const canSend =
    !loading &&
    !uploading &&
    (input.trim().length > 0 || pendingAttachments.length > 0);

  const panelBody = (
    <>
      <div
        ref={scrollRef}
        className="mb-3 max-h-40 space-y-3 overflow-y-auto rounded-lg border border-[var(--border)] bg-[var(--background)] p-3"
      >
        {history.length === 0 && (
          <p className="text-sm text-[var(--muted)]">
            Discuss your diet plan, add allowed foods, or log what you ate — e.g.
            &quot;I had 2 rotis and dal for lunch&quot;
          </p>
        )}
        {history.map((turn, i) => (
          <div key={i}>
            <div
              className={`text-sm ${
                turn.role === "user"
                  ? "ml-6 text-right text-[var(--foreground)]"
                  : "mr-6 text-[var(--muted)]"
              }`}
            >
              <span
                className={`inline-block rounded-lg px-3 py-2 ${
                  turn.role === "user"
                    ? "bg-sky-500/20"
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

            {turn.role === "assistant" && turn.dailyPlan?.length ? (
              <div className="mr-6 mt-2 overflow-x-auto rounded-lg border border-sky-500/20 bg-sky-500/5 p-2 text-xs">
                <p className="mb-1 font-medium text-sky-300">Suggested day plan</p>
                <table className="min-w-full">
                  <tbody>
                    {turn.dailyPlan.map((row, j) => (
                      <tr key={j} className="border-t border-sky-500/10">
                        <td className="py-1 pr-2 capitalize">{row.mealType}</td>
                        <td className="py-1 pr-2">{row.name}</td>
                        <td className="py-1 text-[var(--muted)]">
                          {row.calories} cal
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}

            {turn.role === "assistant" && turn.suggestedFoods?.length ? (
              <div className="mr-6 mt-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-2 text-xs">
                <p className="mb-2 font-medium text-emerald-300">
                  Foods to add to your list
                </p>
                <ul className="mb-2 space-y-1 text-[var(--muted)]">
                  {turn.suggestedFoods.map((food, j) => (
                    <li key={j}>
                      {food.name} — {food.caloriesPerServing} cal
                      {food.servingSize ? ` / ${food.servingSize}` : ""}
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={() => addSuggestedFoods(turn.suggestedFoods!)}
                  className="rounded bg-emerald-600 px-2 py-1 text-white"
                >
                  Add all to My Foods
                </button>
              </div>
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
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="hidden"
          onChange={handleFileSelect}
        />
        <button
          type="button"
          disabled={
            loading || uploading || pendingAttachments.length >= MAX_ATTACHMENTS
          }
          onClick={() => fileInputRef.current?.click()}
          className="shrink-0 rounded-lg border border-[var(--border)] px-3 py-2.5 text-sm disabled:opacity-50"
          title="Attach food photo for discussion"
        >
          📷
        </button>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Discuss diet, plan meals, log what you ate..."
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
    </>
  );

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
              Diet chat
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
