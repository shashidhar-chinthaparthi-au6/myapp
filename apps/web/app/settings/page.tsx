"use client";

import { RequireAuth } from "@/components/require-auth";
import { createApiClient } from "@myapp/shared";
import type {
  AgentCategory,
  AgentConfig,
  AIProviderId,
  ProviderInfo,
  ReasoningEffort,
} from "@myapp/shared";
import { useCallback, useEffect, useState } from "react";

const api = createApiClient("");

const emptyForm = {
  name: "",
  provider: "sarvam" as AIProviderId,
  model: "sarvam-30b",
  temperature: 0.5,
  category: "personal" as AgentCategory,
  systemPrompt: "",
  reasoningEffort: "low" as ReasoningEffort,
  isDefault: false,
};

export default function SettingsPage() {
  return (
    <RequireAuth>
      <SettingsContent />
    </RequireAuth>
  );
}

function SettingsContent() {
  const [providers, setProviders] = useState<ProviderInfo[]>([]);
  const [configs, setConfigs] = useState<AgentConfig[]>([]);
  const [filter, setFilter] = useState<AgentCategory>("personal");
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const [providerList, configList] = await Promise.all([
        api.getProviders(),
        api.getAgentConfigs(),
      ]);
      setProviders(providerList);
      setConfigs(configList);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const selectedProvider = providers.find((p) => p.id === form.provider);
  const filtered = configs.filter((c) => c.category === filter);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const providerInfo = providers.find((p) => p.id === form.provider);
    if (providerInfo && !providerInfo.configured) {
      setError(
        `${providerInfo.name} is not configured. Add an API key in Settings → AI Providers.`
      );
      return;
    }
    setSaving(true);
    setError(undefined);
    try {
      await api.createAgentConfig({ ...form, category: filter });
      setForm({ ...emptyForm, category: filter });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      await api.deleteAgentConfig(id);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to delete");
    }
  }

  async function handleSetDefault(id: string) {
    try {
      await api.updateAgentConfig(id, { isDefault: true });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update");
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-6 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="mb-2 text-2xl font-semibold">Agent Configurations</h1>
          <p className="text-sm text-[var(--muted)]">
            Multiple AI agents — separate configs for personal, work, finances, and health.
            Switch Sarvam, OpenAI, or Anthropic per agent.
          </p>
        </div>
        <a
          href="/settings/providers"
          className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm hover:border-[var(--accent)]"
        >
          AI provider keys →
        </a>
      </div>

      <div className="mb-6 flex rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1">
        {(["personal", "work", "finances", "health"] as AgentCategory[]).map((cat) => (
          <button
            key={cat}
            onClick={() => setFilter(cat)}
            className={`flex-1 rounded-lg py-2 text-sm font-medium capitalize ${
              filter === cat
                ? cat === "personal"
                  ? "bg-indigo-600 text-white"
                  : cat === "work"
                    ? "bg-amber-600 text-white"
                    : "bg-emerald-600 text-white"
                : "text-[var(--muted)]"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {error && (
        <div className="mb-6 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {error}
        </div>
      )}

      <form
        onSubmit={handleCreate}
        className="mb-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6"
      >
        <h2 className="mb-4 text-lg font-medium capitalize">
          New {filter} agent
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="block text-sm">
            Name
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
              placeholder="e.g. Personal assistant"
            />
          </label>
          <label className="block text-sm">
            Provider
            <select
              value={form.provider}
              onChange={(e) => {
                const provider = e.target.value as AIProviderId;
                const info = providers.find((p) => p.id === provider);
                setForm({
                  ...form,
                  provider,
                  model: info?.models[0]?.id ?? "",
                });
              }}
              className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
            >
              {providers.map((p) => (
                <option key={p.id} value={p.id} disabled={!p.configured}>
                  {p.name}
                  {p.configured ? "" : " (not configured)"}
                </option>
              ))}
            </select>
            {selectedProvider && !selectedProvider.configured && (
              <p className="mt-1 text-xs text-amber-300">
                Add an API key in Settings → AI Providers to use this provider.
              </p>
            )}
          </label>
          <label className="block text-sm">
            Model
            <select
              value={form.model}
              onChange={(e) => setForm({ ...form, model: e.target.value })}
              className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
            >
              {selectedProvider?.models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            Temperature ({form.temperature})
            <input
              type="range"
              min={0}
              max={2}
              step={0.1}
              value={form.temperature}
              onChange={(e) =>
                setForm({ ...form, temperature: parseFloat(e.target.value) })
              }
              className="mt-1 w-full"
            />
          </label>
          <label className="col-span-full block text-sm">
            System prompt
            <textarea
              value={form.systemPrompt}
              onChange={(e) =>
                setForm({ ...form, systemPrompt: e.target.value })
              }
              rows={3}
              className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
              placeholder="Optional instructions for this agent..."
            />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.isDefault}
              onChange={(e) =>
                setForm({ ...form, isDefault: e.target.checked })
              }
            />
            Default for {filter}
          </label>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="mt-6 rounded-lg bg-[var(--accent)] px-6 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save agent config"}
        </button>
      </form>

      <div>
        <h2 className="mb-4 text-lg font-medium capitalize">
          {filter} agents ({filtered.length})
        </h2>
        {filtered.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">No configs yet.</p>
        ) : (
          <div className="space-y-3">
            {filtered.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3"
              >
                <div>
                  <p className="font-medium">
                    {c.name}
                    {c.isDefault && (
                      <span className="ml-2 text-xs text-[var(--accent)]">
                        Default
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-[var(--muted)]">
                    {c.provider} / {c.model}
                  </p>
                  {c.systemPrompt && (
                    <p className="mt-1 text-xs text-[var(--muted)] line-clamp-1">
                      {c.systemPrompt}
                    </p>
                  )}
                </div>
                <div className="flex gap-2">
                  {!c.isDefault && (
                    <button
                      onClick={() => handleSetDefault(c.id)}
                      className="text-xs text-[var(--accent)] hover:underline"
                    >
                      Set default
                    </button>
                  )}
                  <button
                    onClick={() => handleDelete(c.id)}
                    className="text-xs text-red-400 hover:underline"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
