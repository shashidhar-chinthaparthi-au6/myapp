"use client";

import { RequireAuth } from "@/components/require-auth";
import { createApiClient } from "@myapp/shared";
import type {
  AIProviderConfigHistoryEntry,
  AIProviderId,
  AIProviderSetting,
} from "@myapp/shared";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

const api = createApiClient("");

const DESCRIPTIONS: Record<AIProviderId, string> = {
  sarvam: "Sarvam 30B and 105B via OpenAI-compatible API.",
  openai: "GPT-4o and GPT-4o Mini.",
  anthropic: "Claude Sonnet and Haiku.",
};

type FormState = {
  apiKey: string;
  baseUrl: string;
  maxOutputTokens: string;
  enabled: boolean;
  notes: string;
};

const emptyForm = (): FormState => ({
  apiKey: "",
  baseUrl: "",
  maxOutputTokens: "",
  enabled: true,
  notes: "",
});

export default function AIProvidersPage() {
  return (
    <RequireAuth>
      <AIProvidersContent />
    </RequireAuth>
  );
}

function AIProvidersContent() {
  const [settings, setSettings] = useState<AIProviderSetting[]>([]);
  const [history, setHistory] = useState<AIProviderConfigHistoryEntry[]>([]);
  const [expanded, setExpanded] = useState<AIProviderId | null>("sarvam");
  const [forms, setForms] = useState<Record<AIProviderId, FormState>>({
    sarvam: emptyForm(),
    openai: emptyForm(),
    anthropic: emptyForm(),
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [verifying, setVerifying] = useState<AIProviderId | null>(null);
  const [verifyMessage, setVerifyMessage] = useState<
    Partial<Record<AIProviderId, string>>
  >({});
  const [error, setError] = useState<string>();
  const [historyFilter, setHistoryFilter] = useState<AIProviderId | "all">(
    "all"
  );

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [providerSettings, historyLogs] = await Promise.all([
        api.getAIProviderSettings(),
        api.getAIProviderHistory(),
      ]);
      setSettings(providerSettings);
      setHistory(historyLogs);
      setForms((prev) => {
        const next = { ...prev };
        for (const s of providerSettings) {
          next[s.provider] = {
            apiKey: "",
            baseUrl: s.baseUrl === s.defaultBaseUrl ? "" : s.baseUrl,
            maxOutputTokens: s.maxOutputTokens ? String(s.maxOutputTokens) : "",
            enabled: s.enabled,
            notes: s.notes,
          };
        }
        return next;
      });
      setError(undefined);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function loadHistory(provider?: AIProviderId) {
    setHistory(await api.getAIProviderHistory(provider));
  }

  async function save(provider: AIProviderId) {
    setSaving(provider);
    setError(undefined);
    try {
      const form = forms[provider];
      await api.upsertAIProviderSetting({
        provider,
        apiKey: form.apiKey.trim() || undefined,
        baseUrl: form.baseUrl.trim() || undefined,
        maxOutputTokens: form.maxOutputTokens
          ? Number(form.maxOutputTokens)
          : undefined,
        enabled: form.enabled,
        notes: form.notes.trim() || undefined,
      });
      await load();
      setForms((f) => ({
        ...f,
        [provider]: { ...f[provider], apiKey: "" },
      }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSaving(null);
    }
  }

  async function verify(provider: AIProviderId) {
    const form = forms[provider];
    const setting = settings.find((s) => s.provider === provider);
    const key = form.apiKey.trim();

    if (!key && !setting?.hasApiKey) {
      setError("Enter an API key to verify");
      return;
    }

    setVerifying(provider);
    setError(undefined);
    setVerifyMessage((m) => ({ ...m, [provider]: undefined }));

    try {
      const result = await api.verifyAIProvider({
        provider,
        apiKey: key || undefined,
        baseUrl: form.baseUrl.trim() || undefined,
        useStoredKey: !key && setting?.hasApiKey,
      });
      setVerifyMessage((m) => ({
        ...m,
        [provider]: result.message,
      }));
      setSettings((prev) =>
        prev.map((s) =>
          s.provider === provider
            ? {
                ...s,
                models: result.models,
                lastVerifiedAt: result.verifiedAt,
                verificationMessage: result.message,
              }
            : s
        )
      );
      await load();
    } catch (e) {
      const message =
        e instanceof Error ? e.message : "Verification failed";
      setVerifyMessage((m) => ({ ...m, [provider]: message }));
      setError(message);
    } finally {
      setVerifying(null);
    }
  }

  async function remove(provider: AIProviderId) {
    if (
      !confirm(
        `Delete ${provider} configuration and API key? This will be recorded in history.`
      )
    ) {
      return;
    }
    setSaving(provider);
    try {
      await api.deleteAIProviderSetting({ provider });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to delete");
    } finally {
      setSaving(null);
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
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">AI Providers</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Store API keys and settings in the database (encrypted). Every
            change is versioned in history.
          </p>
        </div>
        <Link
          href="/settings/usage"
          className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm"
        >
          Usage & billing →
        </Link>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {error}
        </div>
      )}

      <div className="space-y-4">
        {settings.map((setting) => {
          const form = forms[setting.provider];
          const isOpen = expanded === setting.provider;
          return (
            <div
              key={setting.provider}
              className="rounded-xl border border-[var(--border)] bg-[var(--surface)]"
            >
              <button
                type="button"
                onClick={() =>
                  setExpanded(isOpen ? null : setting.provider)
                }
                className="flex w-full items-center justify-between gap-3 p-5 text-left"
              >
                <div>
                  <h2 className="font-medium">{setting.name}</h2>
                  <p className="mt-1 text-sm text-[var(--muted)]">
                    {DESCRIPTIONS[setting.provider]}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-3 py-1 text-xs ${
                    setting.configured
                      ? "bg-green-500/20 text-green-300"
                      : "bg-zinc-500/20 text-zinc-300"
                  }`}
                >
                  {setting.configured
                    ? `Active · ${setting.apiKeyHint}`
                    : setting.hasApiKey
                      ? "Disabled"
                      : "Not configured"}
                </span>
              </button>

              {isOpen && (
                <div className="border-t border-[var(--border)] p-5">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block text-sm sm:col-span-2">
                      <span className="mb-1 block text-[var(--muted)]">
                        API key {setting.hasApiKey && `(current ${setting.apiKeyHint})`}
                      </span>
                      <input
                        type="password"
                        value={form.apiKey}
                        onChange={(e) =>
                          setForms({
                            ...forms,
                            [setting.provider]: {
                              ...form,
                              apiKey: e.target.value,
                            },
                          })
                        }
                        placeholder={
                          setting.hasApiKey
                            ? "Leave blank to keep existing key"
                            : "Paste API key"
                        }
                        className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 font-mono text-sm"
                      />
                    </label>
                    <label className="block text-sm">
                      <span className="mb-1 block text-[var(--muted)]">
                        Base URL (optional)
                      </span>
                      <input
                        value={form.baseUrl}
                        onChange={(e) =>
                          setForms({
                            ...forms,
                            [setting.provider]: {
                              ...form,
                              baseUrl: e.target.value,
                            },
                          })
                        }
                        placeholder={setting.defaultBaseUrl}
                        className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm"
                      />
                    </label>
                    <label className="block text-sm">
                      <span className="mb-1 block text-[var(--muted)]">
                        Max output tokens
                      </span>
                      <input
                        type="number"
                        min={256}
                        value={form.maxOutputTokens}
                        onChange={(e) =>
                          setForms({
                            ...forms,
                            [setting.provider]: {
                              ...form,
                              maxOutputTokens: e.target.value,
                            },
                          })
                        }
                        placeholder="4096"
                        className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm"
                      />
                    </label>
                    <label className="flex items-center gap-2 text-sm sm:col-span-2">
                      <input
                        type="checkbox"
                        checked={form.enabled}
                        onChange={(e) =>
                          setForms({
                            ...forms,
                            [setting.provider]: {
                              ...form,
                              enabled: e.target.checked,
                            },
                          })
                        }
                      />
                      Enabled
                    </label>
                    <label className="block text-sm sm:col-span-2">
                      <span className="mb-1 block text-[var(--muted)]">Notes</span>
                      <textarea
                        value={form.notes}
                        onChange={(e) =>
                          setForms({
                            ...forms,
                            [setting.provider]: {
                              ...form,
                              notes: e.target.value,
                            },
                          })
                        }
                        rows={2}
                        className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm"
                      />
                    </label>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={
                        saving === setting.provider ||
                        verifying === setting.provider
                      }
                      onClick={() => save(setting.provider)}
                      className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                    >
                      {saving === setting.provider ? "Saving..." : "Save"}
                    </button>
                    <button
                      type="button"
                      disabled={
                        saving === setting.provider ||
                        verifying === setting.provider ||
                        (!form.apiKey.trim() && !setting.hasApiKey)
                      }
                      onClick={() => verify(setting.provider)}
                      className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm disabled:opacity-50"
                    >
                      {verifying === setting.provider
                        ? "Verifying..."
                        : "Verify key"}
                    </button>
                    {setting.hasApiKey && (
                      <button
                        type="button"
                        disabled={saving === setting.provider}
                        onClick={() => remove(setting.provider)}
                        className="rounded-lg border border-red-500/40 px-4 py-2 text-sm text-red-300 disabled:opacity-50"
                      >
                        Delete config
                      </button>
                    )}
                  </div>

                  {verifyMessage[setting.provider] && (
                    <p
                      className={`mt-3 text-sm ${
                        verifyMessage[setting.provider]?.includes("verified")
                          ? "text-green-300"
                          : "text-red-300"
                      }`}
                    >
                      {verifyMessage[setting.provider]}
                    </p>
                  )}

                  <div className="mt-4">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-medium">
                        Available models ({setting.models.length})
                      </h3>
                      {setting.lastVerifiedAt && (
                        <span className="text-xs text-[var(--muted)]">
                          Verified{" "}
                          {new Date(setting.lastVerifiedAt).toLocaleString()}
                        </span>
                      )}
                    </div>
                    {setting.models.length === 0 ? (
                      <p className="text-xs text-[var(--muted)]">
                        Verify your key to load models from the provider API.
                      </p>
                    ) : (
                      <ul className="max-h-48 space-y-1 overflow-y-auto rounded-lg border border-[var(--border)] bg-[var(--background)] p-3 text-xs">
                        {setting.models.map((model) => (
                          <li
                            key={model.id}
                            className="flex flex-wrap items-baseline justify-between gap-2"
                          >
                            <span className="font-mono text-[var(--foreground)]">
                              {model.id}
                            </span>
                            <span className="text-[var(--muted)]">
                              {model.name}
                              {model.contextWindow
                                ? ` · ${model.contextWindow.toLocaleString()} ctx`
                                : ""}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                    {!setting.lastVerifiedAt && setting.models.length > 0 && (
                      <p className="mt-2 text-xs text-[var(--muted)]">
                        Showing default model list — verify key for live models
                        from your account.
                      </p>
                    )}
                  </div>

                  {setting.updatedAt && (
                    <p className="mt-3 text-xs text-[var(--muted)]">
                      Updated {new Date(setting.updatedAt).toLocaleString()}
                    </p>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <section className="mt-10">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-medium">Change history</h2>
          <select
            value={historyFilter}
            onChange={async (e) => {
              const val = e.target.value as AIProviderId | "all";
              setHistoryFilter(val);
              await loadHistory(val === "all" ? undefined : val);
            }}
            className="rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-1.5 text-sm"
          >
            <option value="all">All providers</option>
            <option value="sarvam">Sarvam</option>
            <option value="openai">OpenAI</option>
            <option value="anthropic">Anthropic</option>
          </select>
        </div>

        {history.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">No history yet.</p>
        ) : (
          <div className="space-y-2">
            {history.map((entry) => (
              <div
                key={entry.id}
                className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4 text-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium capitalize">
                    {entry.provider} · {entry.action.replace("_", " ")}
                  </p>
                  <p className="text-xs text-[var(--muted)]">
                    {new Date(entry.createdAt).toLocaleString()} ·{" "}
                    {entry.changedByName}
                  </p>
                </div>
                <p className="mt-1 text-[var(--muted)]">{entry.summary}</p>
                <p className="mt-2 text-xs text-[var(--muted)]">
                  Key: {entry.snapshot.apiKeyHint || "none"} · Enabled:{" "}
                  {entry.snapshot.enabled ? "yes" : "no"}
                  {entry.snapshot.maxOutputTokens
                    ? ` · Max tokens: ${entry.snapshot.maxOutputTokens}`
                    : ""}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
