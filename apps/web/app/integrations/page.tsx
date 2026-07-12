"use client";

import { RequireAuth } from "@/components/require-auth";
import { createApiClient } from "@myapp/shared";
import type { GitHubRepo, IntegrationStatus, VercelProject } from "@myapp/shared";
import { useCallback, useEffect, useState } from "react";

const api = createApiClient("");

export default function IntegrationsPage() {
  return (
    <RequireAuth>
      <IntegrationsContent />
    </RequireAuth>
  );
}

function IntegrationsContent() {
  const [status, setStatus] = useState<IntegrationStatus | null>(null);
  const [repos, setRepos] = useState<GitHubRepo[]>([]);
  const [projects, setProjects] = useState<VercelProject[]>([]);
  const [vercelToken, setVercelToken] = useState("");
  const [selectedProject, setSelectedProject] = useState("");
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const s = await api.getIntegrations();
      setStatus(s);
      if (s.github.connected) {
        const r = await api.getGitHubRepos();
        setRepos(r);
      }
      if (s.vercel.connected) {
        const p = await api.getVercelProjects();
        setProjects(p);
        if (s.vercel.projectName) setSelectedProject(s.vercel.projectName);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function connectRepo(repo: GitHubRepo) {
    try {
      await api.connectRepo({
        repoId: repo.id,
        owner: repo.owner,
        name: repo.name,
        fullName: repo.fullName,
        defaultBranch: repo.defaultBranch,
        url: repo.url,
      });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to connect repo");
    }
  }

  async function connectVercel() {
    if (!vercelToken.trim()) return;
    try {
      await api.connectVercel({
        token: vercelToken,
        projectName: selectedProject || undefined,
      });
      setVercelToken("");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to connect Vercel");
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-6 py-8 text-[var(--muted)]">
        Loading...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-6 py-8">
      <h1 className="mb-2 text-2xl font-semibold">Integrations</h1>
      <p className="mb-8 text-sm text-[var(--muted)]">
        Connect GitHub and Vercel to enable AI code changes and auto-deploy.
      </p>

      {error && (
        <div className="mb-6 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {error}
        </div>
      )}

      <section className="mb-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-medium">GitHub</h2>
          <span
            className={`text-xs ${status?.github.connected ? "text-green-400" : "text-[var(--muted)]"}`}
          >
            {status?.github.connected
              ? `@${status.github.username}`
              : "Not connected"}
          </span>
        </div>

        {status?.repo && (
          <div className="mb-4 rounded-lg border border-[var(--accent)]/30 bg-[var(--accent)]/10 px-4 py-3 text-sm">
            Connected repo: <strong>{status.repo.fullName}</strong>
            <button
              onClick={() => api.disconnectRepo().then(load)}
              className="ml-4 text-xs text-red-400 hover:underline"
            >
              Disconnect
            </button>
          </div>
        )}

        {status?.github.connected && (
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {repos.map((repo) => (
              <button
                key={repo.id}
                onClick={() => connectRepo(repo)}
                className={`flex w-full items-center justify-between rounded-lg border px-4 py-3 text-left text-sm transition-colors hover:border-[var(--accent)] ${
                  status?.repo?.fullName === repo.fullName
                    ? "border-[var(--accent)] bg-[var(--accent)]/10"
                    : "border-[var(--border)]"
                }`}
              >
                <span>{repo.fullName}</span>
                <span className="text-xs text-[var(--muted)]">
                  {repo.private ? "private" : "public"}
                </span>
              </button>
            ))}
          </div>
        )}

        {!status?.github.connected && (
          <a
            href="/api/auth/github"
            className="inline-block rounded-lg bg-[var(--accent)] px-4 py-2 text-sm text-white"
          >
            Sign in with GitHub
          </a>
        )}
      </section>

      <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-medium">Vercel</h2>
          <span
            className={`text-xs ${status?.vercel.connected ? "text-green-400" : "text-[var(--muted)]"}`}
          >
            {status?.vercel.connected ? "Connected" : "Not connected"}
          </span>
        </div>

        {status?.vercel.connected ? (
          <div>
            <p className="mb-4 text-sm text-[var(--muted)]">
              Project: {status.vercel.projectName ?? "Not selected"}
            </p>
            {projects.length > 0 && (
              <select
                value={selectedProject}
                onChange={(e) => setSelectedProject(e.target.value)}
                className="mb-4 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm"
              >
                <option value="">Select project</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.name}>
                    {p.name}
                  </option>
                ))}
              </select>
            )}
            <button
              onClick={() => api.disconnectVercel().then(load)}
              className="text-sm text-red-400 hover:underline"
            >
              Disconnect Vercel
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <input
              type="password"
              value={vercelToken}
              onChange={(e) => setVercelToken(e.target.value)}
              placeholder="Vercel API token"
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm"
            />
            <button
              onClick={connectVercel}
              className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm text-white"
            >
              Connect Vercel
            </button>
            <p className="text-xs text-[var(--muted)]">
              Create a token at vercel.com/account/tokens
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
