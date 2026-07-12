import { createAuthenticatedClient } from "@/lib/auth";
import type { OAuthProviderId, OAuthProviderSetting } from "@myapp/shared";
import { colors, spacing } from "@/lib/theme";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";

const PROVIDERS: OAuthProviderId[] = [
  "google",
  "github",
  "facebook",
  "instagram",
];

export default function AuthSettingsScreen() {
  const [settings, setSettings] = useState<OAuthProviderSetting[]>([]);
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
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<OAuthProviderId | null>(null);
  const [error, setError] = useState<string>();

  const load = useCallback(async () => {
    try {
      const api = await createAuthenticatedClient();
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
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function saveProvider(provider: OAuthProviderId) {
    setSaving(provider);
    setError(undefined);
    try {
      const api = await createAuthenticatedClient();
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

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  const byProvider = new Map(settings.map((item) => [item.provider, item]));

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Login Providers</Text>
      <Text style={styles.subtitle}>
        Configure OAuth apps for this deployment. Each client can use their own
        provider credentials.
      </Text>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {PROVIDERS.map((provider) => {
        const meta = byProvider.get(provider);
        const form = forms[provider];

        return (
          <View key={provider} style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>{provider}</Text>
              <Switch
                value={form.enabled}
                onValueChange={(enabled) =>
                  setForms({
                    ...forms,
                    [provider]: { ...form, enabled },
                  })
                }
              />
            </View>

            {meta?.callbackUrl ? (
              <Text style={styles.callback}>{meta.callbackUrl}</Text>
            ) : null}

            <TextInput
              style={styles.input}
              placeholder="Client ID"
              placeholderTextColor={colors.muted}
              value={form.clientId}
              onChangeText={(clientId) =>
                setForms({
                  ...forms,
                  [provider]: { ...form, clientId },
                })
              }
            />
            <TextInput
              style={styles.input}
              placeholder={
                meta?.hasSecret
                  ? "Client secret (leave blank to keep)"
                  : "Client secret"
              }
              placeholderTextColor={colors.muted}
              secureTextEntry
              value={form.clientSecret}
              onChangeText={(clientSecret) =>
                setForms({
                  ...forms,
                  [provider]: { ...form, clientSecret },
                })
              }
            />

            <Pressable
              style={[styles.button, saving === provider && styles.disabled]}
              onPress={() => saveProvider(provider)}
              disabled={saving === provider || !form.clientId.trim()}
            >
              <Text style={styles.buttonText}>
                {saving === provider ? "Saving..." : "Save provider"}
              </Text>
            </Pressable>
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: colors.background,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    color: colors.foreground,
    marginBottom: spacing.sm,
  },
  subtitle: {
    fontSize: 14,
    color: colors.muted,
    marginBottom: spacing.lg,
    lineHeight: 20,
  },
  error: { color: colors.error, marginBottom: spacing.md },
  card: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.sm,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: colors.foreground,
    textTransform: "capitalize",
  },
  callback: {
    fontSize: 11,
    color: colors.muted,
    marginBottom: spacing.sm,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: spacing.md,
    color: colors.foreground,
    marginBottom: spacing.sm,
  },
  button: {
    backgroundColor: colors.accent,
    borderRadius: 8,
    padding: spacing.md,
    alignItems: "center",
  },
  buttonText: { color: "#fff", fontWeight: "600" },
  disabled: { opacity: 0.5 },
});
