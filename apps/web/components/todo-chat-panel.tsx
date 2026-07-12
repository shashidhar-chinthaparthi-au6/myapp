"use client";

import { createApiClient } from "@myapp/shared";
import type { TodoCategory, TodoChatResponse, TodoChatTurn } from "@myapp/shared";
import { useEffect, useRef, useState } from "react";

const api = createApiClient("");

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
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [history, mcq, loading]);

  async function send(message: string, mcqAnswer?: { field: string; value: string }) {
    if (!message.trim() || loading) return;

    const userTurn: TodoChatTurn = { role: "user", content: message.trim() };
    const nextHistory = [...history, userTurn];
    setHistory(nextHistory);
    setInput("");
    setMcq(undefined);
    setLoading(true);

    try {
      const res = await api.chatTodos({
        message: message.trim(),
        category,
        history: history,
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

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    send(input);
  }

  function handleMcq(optionId: string, label: string) {
    if (!mcq) return;
    send(label, { field: mcq.field, value: optionId });
  }

  return (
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
                  Describe a task or paste a list — each item becomes its own
                  task in the current tab. I&apos;ll ask quick questions if
                  needed.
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

            <form onSubmit={handleSubmit} className="flex gap-2">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Describe a task to create..."
                disabled={loading}
                className="min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="shrink-0 rounded-lg bg-[var(--accent)] px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
              >
                Send
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
