"use client";

import { RequireAuth } from "@/components/require-auth";
import { createApiClient } from "@myapp/shared";
import type { OAuthProviderId, OAuthProviderSetting } from "@myapp/shared";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

const api = createApiClient("");

const PROVIDER_ORDER: OAuthProviderId[] = [
  "google",
  "github",
  "facebook",
  "instagram",
];

export default function AuthSettingsPage() {
  return (
    <RequireAuth>
      <AuthSettingsContent />
    </RequireAuth>
  );
}

function AuthSettingsContent() {
  const [settings, setSettings] = useState<OAuthProviderSetting[]>([]);
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState<OAuthProviderId | null>(null);
  const [forms, setForms] = useState<
    Record<
      OAuthProviderId,
      { clientId: string; clientSecret: string; enabled: boolean }
    >
  >({
    google: { clientId: "", clientSecret: "", enabled: true },
    github: { clientId: "", clientSecret: "", enabled: true },
    facebook: { clientId: "", clientSecret: "", enabled: true },
    instagram: { clientId: "", clientSecret: "", enabled: true },
  });

  const load = useCallback(async () => {
    try {
      const list = await api.getOAuthProviderSettings();
      setSettings(list);
      setForms((prev) => {
        const next = { ...prev };
        for (const item of list) {
          next[item.provider] = {
            clientId: item.clientId,
            clientSecret: "",
            enabled: item.enabled,
          };
        }
        return next;
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleSave(provider: OAuthProviderId) {
    setSaving(provider);
    setError(undefined);
    try {
      const form = forms[provider];
      await api.upsertOAuthProvider({
        provider,
        clientId: form.clientId.trim(),
        clientSecret: form.clientSecret.trim() || undefined,
        enabled: form.enabled,
      });
      setForms((prev) => ({
        ...prev,
        [provider]: { ...prev[provider], clientSecret: "" },
      }));
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSaving(null);
    }
  }

  const byProvider = new Map(settings.map((item) => [item.provider, item]));

  return (
    <div className="mx-auto max-w-4xl px-6 py-8">
      <div className="mb-6 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Login Providers</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Configure OAuth apps for this deployment. Each client you deploy can
            use their own Google, GitHub, Facebook, and Instagram credentials.
          </p>
        </div>
        <Link
          href="/settings"
          className="text-sm text-[var(--accent)] hover:underline"
        >
          Agent configs
        </Link>
      </div>

      {error && (
        <div className="mb-6 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {error}
        </div>
      )}

      <div className="space-y-6">
        {PROVIDER_ORDER.map((provider) => {
          const meta = byProvider.get(provider);
          const form = forms[provider];
          const status = meta?.configured
            ? "Configured"
            : meta?.source === "environment"
              ? "Using environment fallback"
              : "Not configured";

          return (
            <section
              key={provider}
              className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6"
            >
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-medium capitalize">{provider}</h2>
                  <p className="text-xs text-[var(--muted)]">{status}</p>
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={form.enabled}
                    onChange={(e) =>
                      setForms({
                        ...forms,
                        [provider]: {
                          ...form,
                          enabled: e.target.checked,
                        },
                      })
                    }
                  />
                  Enabled
                </label>
              </div>

              {meta?.callbackUrl && (
                <p className="mb-4 rounded-lg bg-[var(--background)] px-3 py-2 text-xs text-[var(--muted)]">
                  Callback URL:{" "}
                  <code className="text-[var(--foreground)]">
                    {meta.callbackUrl}
                  </code>
                </p>
              )}

              <div className="grid gap-4 md:grid-cols-2">
                <label className="block text-sm">
                  Client ID
                  <input
                    value={form.clientId}
                    onChange={(e) =>
                      setForms({
                        ...forms,
                        [provider]: { ...form, clientId: e.target.value },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                    placeholder="App client ID"
                  />
                </label>
                <label className="block text-sm">
                  Client secret
                  <input
                    type="password"
                    value={form.clientSecret}
                    onChange={(e) =>
                      setForms({
                        ...forms,
                        [provider]: {
                          ...form,
                          clientSecret: e.target.value,
                        },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                    placeholder={
                      meta?.hasSecret
                        ? "Leave blank to keep current secret"
                        : "App client secret"
                    }
                  />
                </label>
              </div>

              <button
                onClick={() => handleSave(provider)}
                disabled={saving === provider || !form.clientId.trim()}
                className="mt-4 rounded-lg bg-[var(--accent)] px-5 py-2 text-sm font-medium text-white disabled:opacity-50"
              >
                {saving === provider ? "Saving..." : "Save provider"}
              </button>
            </section>
          );
        })}
      </div>
    </div>
  );
}
