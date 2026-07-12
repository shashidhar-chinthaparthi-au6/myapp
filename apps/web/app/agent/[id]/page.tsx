"use client";

import { createApiClient } from "@myapp/shared";
import type { AgentRun } from "@myapp/shared";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

const api = createApiClient("");

export default function AgentRunPage() {
  const params = useParams();
  const id = params.id as string;
  const [run, setRun] = useState<AgentRun | null>(null);
  const [error, setError] = useState<string>();
  const [acting, setActing] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await api.getAgentRun(id);
      setRun(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load run");
    }
  }, [id]);

  useEffect(() => {
    load();
    const interval = setInterval(load, 3000);
    return () => clearInterval(interval);
  }, [load]);

  async function approve() {
    setActing(true);
    try {
      const updated = await api.approveAgentRun(id);
      setRun(updated);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Approve failed");
    } finally {
      setActing(false);
    }
  }

  async function reject() {
    setActing(true);
    try {
      const updated = await api.rejectAgentRun(id);
      setRun(updated);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Reject failed");
    } finally {
      setActing(false);
    }
  }

  if (!run && !error) {
    return (
      <div className="mx-auto max-w-4xl px-6 py-8 text-[var(--muted)]">
        Loading agent run...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-6 py-8">
      <Link href="/chat" className="mb-4 inline-block text-sm text-[var(--muted)] hover:text-white">
        ← Back to chat
      </Link>

      <h1 className="mb-2 text-2xl font-semibold">Agent Run</h1>
      <p className="mb-6 text-sm text-[var(--muted)]">{run?.prompt}</p>

      {error && (
        <div className="mb-6 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {error}
        </div>
      )}

      {run && (
        <>
          <div className="mb-6 flex items-center gap-3">
            <StatusBadge status={run.status} />
            {run.branch && (
              <span className="text-sm text-[var(--muted)]">
                branch: {run.branch}
              </span>
            )}
          </div>

          {run.diffSummary && (
            <div className="mb-6 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <h2 className="mb-2 font-medium">Summary</h2>
              <p className="text-sm text-[var(--muted)]">{run.diffSummary}</p>
              {run.commitMessage && (
                <p className="mt-2 text-xs font-mono text-[var(--accent)]">
                  {run.commitMessage}
                </p>
              )}
            </div>
          )}

          {run.diffContent && (
            <div className="mb-6 max-h-96 overflow-auto rounded-xl border border-[var(--border)] bg-[var(--background)] p-4">
              <h2 className="mb-2 font-medium">Diff</h2>
              <pre className="text-xs whitespace-pre-wrap font-mono text-[var(--muted)]">
                {run.diffContent}
              </pre>
            </div>
          )}

          {run.status === "awaiting_approval" && (
            <div className="mb-6 flex gap-3">
              <button
                onClick={approve}
                disabled={acting}
                className="rounded-lg bg-green-600 px-6 py-2 text-sm font-medium text-white hover:bg-green-500 disabled:opacity-50"
              >
                Approve & Push
              </button>
              <button
                onClick={reject}
                disabled={acting}
                className="rounded-lg border border-red-500/50 px-6 py-2 text-sm text-red-400 hover:bg-red-500/10 disabled:opacity-50"
              >
                Reject
              </button>
            </div>
          )}

          {run.deployUrl && (
            <a
              href={run.deployUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mb-6 inline-block rounded-lg bg-[var(--accent)] px-4 py-2 text-sm text-white"
            >
              View deployment →
            </a>
          )}

          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <h2 className="mb-3 font-medium">Logs</h2>
            <div className="space-y-1">
              {run.logs.map((log, i) => (
                <p key={i} className="text-xs text-[var(--muted)] font-mono">
                  {log}
                </p>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    pending: "bg-yellow-500/20 text-yellow-300",
    running: "bg-blue-500/20 text-blue-300",
    awaiting_approval: "bg-amber-500/20 text-amber-300",
    completed: "bg-green-500/20 text-green-300",
    failed: "bg-red-500/20 text-red-300",
    rejected: "bg-gray-500/20 text-gray-300",
  };
  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-medium ${colors[status] ?? ""}`}
    >
      {status.replace("_", " ")}
    </span>
  );
}
