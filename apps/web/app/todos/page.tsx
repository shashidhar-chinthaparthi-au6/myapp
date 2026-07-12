"use client";

import { RequireAuth } from "@/components/require-auth";
import { TodoChatPanel } from "@/components/todo-chat-panel";
import { createApiClient } from "@myapp/shared";
import type { AgentConfig, Todo, TodoCategory, TodoStatus } from "@myapp/shared";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

const api = createApiClient("");

const STATUS_LABELS: Record<TodoStatus, string> = {
  todo: "To do",
  in_progress: "In progress",
  done: "Done",
};

const STATUS_COLORS: Record<TodoStatus, string> = {
  todo: "bg-zinc-500/20 text-zinc-300",
  in_progress: "bg-blue-500/20 text-blue-300",
  done: "bg-green-500/20 text-green-300",
};

export default function TodosPage() {
  return (
    <RequireAuth>
      <TodosContent />
    </RequireAuth>
  );
}

function TodosContent() {
  const [category, setCategory] = useState<TodoCategory>("personal");
  const [todos, setTodos] = useState<Todo[]>([]);
  const [agentConfigs, setAgentConfigs] = useState<AgentConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [showForm, setShowForm] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(undefined);
    try {
      const [todoList, configs] = await Promise.all([
        api.getTodos(category),
        api.getAgentConfigs(),
      ]);
      setTodos(todoList);
      setAgentConfigs(configs.filter((c) => c.category === category));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, [category]);

  useEffect(() => {
    load();
  }, [load]);

  async function createTodo(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      await api.createTodo({
        title: title.trim(),
        description: description.trim(),
        category,
      });
      setTitle("");
      setDescription("");
      setShowForm(false);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create");
    }
  }

  async function updateStatus(id: string, status: TodoStatus) {
    try {
      await api.updateTodo(id, { status });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update");
    }
  }

  async function deleteTodo(id: string) {
    if (!confirm("Delete this task?")) return;
    try {
      await api.deleteTodo(id);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to delete");
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-6 pb-72 pt-8">
      {/* Personal / Work tabs at top */}
      <div className="mb-6 flex rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1">
        {(["personal", "work"] as TodoCategory[]).map((cat) => (
          <button
            key={cat}
            onClick={() => setCategory(cat)}
            className={`flex-1 rounded-lg py-2.5 text-sm font-medium capitalize transition-colors ${
              category === cat
                ? cat === "personal"
                  ? "bg-indigo-600 text-white"
                  : "bg-amber-600 text-white"
                : "text-[var(--muted)] hover:text-white"
            }`}
          >
            {cat === "personal" ? "Personal" : "Work"}
          </button>
        ))}
      </div>

      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold capitalize">{category} Tasks</h1>
          <p className="text-sm text-[var(--muted)]">
            {agentConfigs.length > 0
              ? `${agentConfigs.length} agent config(s) for ${category}`
              : `No agent config for ${category} — add one in Settings`}
          </p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--accent-hover)]"
        >
          + New task
        </button>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {error}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={createTodo}
          className="mb-6 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"
        >
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Task title"
            className="mb-3 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm"
            required
          />
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Description (optional)"
            rows={2}
            className="mb-3 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm text-white"
            >
              Create
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <p className="text-center text-[var(--muted)]">Loading...</p>
      ) : todos.length === 0 ? (
        <p className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center text-[var(--muted)]">
          No {category} tasks yet. Create one above.
        </p>
      ) : (
        <ul className="space-y-3">
          {todos.map((todo) => (
            <li
              key={todo.id}
              className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <Link href={`/todos/${todo.id}`} className="flex-1 min-w-0">
                  <p className="font-medium hover:text-[var(--accent)]">
                    {todo.title}
                  </p>
                  {todo.description && (
                    <p className="mt-1 text-sm text-[var(--muted)] line-clamp-2">
                      {todo.description}
                    </p>
                  )}
                  <p className="mt-2 text-xs text-[var(--muted)]">
                    {todo.commentCount} comment{todo.commentCount !== 1 ? "s" : ""}
                  </p>
                </Link>
                <div className="flex shrink-0 flex-col items-end gap-2">
                  <select
                    value={todo.status}
                    onChange={(e) =>
                      updateStatus(todo.id, e.target.value as TodoStatus)
                    }
                    className={`rounded-full px-2 py-1 text-xs font-medium ${STATUS_COLORS[todo.status]}`}
                  >
                    {(Object.keys(STATUS_LABELS) as TodoStatus[]).map((s) => (
                      <option key={s} value={s}>
                        {STATUS_LABELS[s]}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={() => deleteTodo(todo.id)}
                    className="text-xs text-red-400 hover:underline"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <TodoChatPanel category={category} onTodoCreated={load} />
    </div>
  );
}
