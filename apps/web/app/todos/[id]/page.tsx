"use client";

import { RequireAuth } from "@/components/require-auth";
import { createApiClient } from "@myapp/shared";
import type { TodoDetail, TodoStatus } from "@myapp/shared";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

const api = createApiClient("");

const STATUS_LABELS: Record<TodoStatus, string> = {
  todo: "To do",
  in_progress: "In progress",
  done: "Done",
};

export default function TodoDetailPage() {
  return (
    <RequireAuth>
      <TodoDetailContent />
    </RequireAuth>
  );
}

function TodoDetailContent() {
  const params = useParams();
  const id = params.id as string;
  const [todo, setTodo] = useState<TodoDetail | null>(null);
  const [error, setError] = useState<string>();
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await api.getTodo(id);
      setTodo(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  async function updateStatus(status: TodoStatus) {
    try {
      await api.updateTodo(id, { status });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update");
    }
  }

  async function addComment(e: React.FormEvent) {
    e.preventDefault();
    if (!comment.trim()) return;
    setSaving(true);
    try {
      await api.addComment(id, { content: comment.trim() });
      setComment("");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to add comment");
    } finally {
      setSaving(false);
    }
  }

  async function removeComment(commentId: string) {
    try {
      await api.deleteComment(id, commentId);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to delete comment");
    }
  }

  if (!todo && !error) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-8 text-[var(--muted)]">
        Loading...
      </div>
    );
  }

  if (!todo) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-8">
        <p className="text-red-300">{error}</p>
        <Link href="/todos" className="mt-4 inline-block text-[var(--accent)]">
          ← Back to todos
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-6 py-8">
      <Link href="/todos" className="mb-4 inline-block text-sm text-[var(--muted)] hover:text-white">
        ← Back to todos
      </Link>

      <div className="mb-2 flex items-center gap-2">
        <span
          className={`rounded-full px-2 py-0.5 text-xs capitalize ${
            todo.category === "personal"
              ? "bg-indigo-500/20 text-indigo-300"
              : "bg-amber-500/20 text-amber-300"
          }`}
        >
          {todo.category}
        </span>
        <select
          value={todo.status}
          onChange={(e) => updateStatus(e.target.value as TodoStatus)}
          className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs"
        >
          {(Object.keys(STATUS_LABELS) as TodoStatus[]).map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </select>
      </div>

      <h1 className="mb-2 text-2xl font-semibold">{todo.title}</h1>
      {todo.description && (
        <p className="mb-6 text-[var(--muted)] whitespace-pre-wrap">
          {todo.description}
        </p>
      )}

      {error && (
        <div className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {error}
        </div>
      )}

      <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <h2 className="mb-4 font-medium">
          Comments ({todo.comments.length})
        </h2>

        {todo.comments.length === 0 ? (
          <p className="mb-4 text-sm text-[var(--muted)]">No comments yet.</p>
        ) : (
          <ul className="mb-4 space-y-3">
            {todo.comments.map((c) => (
              <li
                key={c.id}
                className="rounded-lg border border-[var(--border)] bg-[var(--background)] p-3"
              >
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-xs font-medium text-[var(--accent)]">
                    {c.authorName}
                  </span>
                  <button
                    onClick={() => removeComment(c.id)}
                    className="text-xs text-red-400 hover:underline"
                  >
                    Delete
                  </button>
                </div>
                <p className="text-sm whitespace-pre-wrap">{c.content}</p>
                <p className="mt-1 text-xs text-[var(--muted)]">
                  {new Date(c.createdAt).toLocaleString()}
                </p>
              </li>
            ))}
          </ul>
        )}

        <form onSubmit={addComment} className="flex gap-2">
          <input
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Add a comment..."
            className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={saving || !comment.trim()}
            className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm text-white disabled:opacity-50"
          >
            {saving ? "..." : "Add"}
          </button>
        </form>
      </section>
    </div>
  );
}
