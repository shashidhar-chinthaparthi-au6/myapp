"use client";

import { RequireAuth } from "@/components/require-auth";
import { createApiClient } from "@myapp/shared";
import type { AIPreset, AIProviderId, ProviderInfo, ReasoningEffort } from "@myapp/shared";
import { useCallback, useEffect, useState } from "react";

const api = createApiClient("");

const emptyForm = {
  name: "",
  provider: "sarvam" as AIProviderId,
  model: "sarvam-30b",
  temperature: 0.5,
  maxTokens: 4096,
  reasoningEffort: "low" as ReasoningEffort,
  isDefault: true,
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
  const [presets, setPresets] = useState<AIPreset[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const [providerList, presetList] = await Promise.all([
        api.getProviders(),
        api.getPresets(),
      ]);
      setProviders(providerList);
      setPresets(presetList);
    } catch (e) {
      const message = e instanceof Error ? e.message : "Failed to load settings";
      setError(
        message === "Unauthorized"
          ? "Please sign in first."
          : message
      );
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const selectedProvider = providers.find((p) => p.id === form.provider);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(undefined);
    try {
      await api.createPreset(form);
      setForm(emptyForm);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save preset");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      await api.deletePreset(id);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to delete preset");
    }
  }

  async function handleSetDefault(id: string) {
    try {
      await api.updatePreset(id, { isDefault: true });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to set default");
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-6 py-8">
      <h1 className="mb-2 text-2xl font-semibold">AI Settings</h1>
      <p className="mb-8 text-sm text-[var(--muted)]">
        Configure AI providers and save presets. Default: Sarvam AI.
      </p>

      {error && (
        <div className="mb-6 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {error}
        </div>
      )}

      <div className="mb-10 grid gap-4 md:grid-cols-3">
        {providers.map((p) => (
          <div
            key={p.id}
            className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"
          >
            <div className="mb-1 flex items-center justify-between">
              <h3 className="font-medium">{p.name}</h3>
              <span
                className={`text-xs ${p.configured ? "text-green-400" : "text-[var(--muted)]"}`}
              >
                {p.configured ? "Ready" : "No API key"}
              </span>
            </div>
            <p className="text-xs text-[var(--muted)]">
              {p.models.map((m) => m.id).join(", ")}
            </p>
          </div>
        ))}
      </div>

      <form
        onSubmit={handleCreate}
        className="mb-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6"
      >
        <h2 className="mb-4 text-lg font-medium">New Preset</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="block text-sm">
            Name
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
              placeholder="e.g. Sarvam Fast"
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
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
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
          {form.provider === "sarvam" && (
            <label className="block text-sm">
              Reasoning Effort
              <select
                value={form.reasoningEffort}
                onChange={(e) =>
                  setForm({
                    ...form,
                    reasoningEffort: e.target.value as ReasoningEffort,
                  })
                }
                className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </label>
          )}
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.isDefault}
              onChange={(e) =>
                setForm({ ...form, isDefault: e.target.checked })
              }
            />
            Set as default preset
          </label>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="mt-6 rounded-lg bg-[var(--accent)] px-6 py-2 text-sm font-medium text-white hover:bg-[var(--accent-hover)] disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save Preset"}
        </button>
      </form>

      <div>
        <h2 className="mb-4 text-lg font-medium">Saved Presets</h2>
        {presets.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">No presets yet.</p>
        ) : (
          <div className="space-y-3">
            {presets.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3"
              >
                <div>
                  <p className="font-medium">
                    {p.name}
                    {p.isDefault && (
                      <span className="ml-2 text-xs text-[var(--accent)]">
                        Default
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-[var(--muted)]">
                    {p.provider} / {p.model} · temp {p.temperature}
                  </p>
                </div>
                <div className="flex gap-2">
                  {!p.isDefault && (
                    <button
                      onClick={() => handleSetDefault(p.id)}
                      className="text-xs text-[var(--accent)] hover:underline"
                    >
                      Set default
                    </button>
                  )}
                  <button
                    onClick={() => handleDelete(p.id)}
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
