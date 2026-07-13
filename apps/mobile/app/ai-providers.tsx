import { createAuthenticatedClient } from "@/lib/auth";
import type {
  AIProviderConfigHistoryEntry,
  AIProviderId,
  AIProviderSetting,
} from "@myapp/shared";
import { colors, spacing } from "@/lib/theme";
import { Link, useRouter, type Href } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";

export default function AIProvidersScreen() {
  const router = useRouter();
  const [settings, setSettings] = useState<AIProviderSetting[]>([]);
  const [history, setHistory] = useState<AIProviderConfigHistoryEntry[]>([]);
  const [expanded, setExpanded] = useState<AIProviderId | null>("sarvam");
  const [apiKeys, setApiKeys] = useState<Record<AIProviderId, string>>({
    sarvam: "",
    openai: "",
    anthropic: "",
  });
  const [notes, setNotes] = useState<Record<AIProviderId, string>>({
    sarvam: "",
    openai: "",
    anthropic: "",
  });
  const [enabled, setEnabled] = useState<Record<AIProviderId, boolean>>({
    sarvam: true,
    openai: true,
    anthropic: true,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<AIProviderId | null>(null);
  const [verifying, setVerifying] = useState<AIProviderId | null>(null);
  const [verifyMessage, setVerifyMessage] = useState<
    Partial<Record<AIProviderId, string>>
  >({});

  const load = useCallback(async () => {
    try {
      const api = await createAuthenticatedClient();
      const [providerSettings, historyLogs] = await Promise.all([
        api.getAIProviderSettings(),
        api.getAIProviderHistory(),
      ]);
      setSettings(providerSettings);
      setHistory(historyLogs);
      const nextNotes = { sarvam: "", openai: "", anthropic: "" };
      const nextEnabled = { sarvam: true, openai: true, anthropic: true };
      for (const s of providerSettings) {
        nextNotes[s.provider] = s.notes;
        nextEnabled[s.provider] = s.enabled;
      }
      setNotes(nextNotes);
      setEnabled(nextEnabled);
    } catch (e) {
      Alert.alert("Error", e instanceof Error ? e.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function save(provider: AIProviderId) {
    setSaving(provider);
    try {
      const api = await createAuthenticatedClient();
      await api.upsertAIProviderSetting({
        provider,
        apiKey: apiKeys[provider].trim() || undefined,
        enabled: enabled[provider],
        notes: notes[provider].trim() || undefined,
      });
      setApiKeys((k) => ({ ...k, [provider]: "" }));
      await load();
    } catch (e) {
      Alert.alert("Error", e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSaving(null);
    }
  }

  async function verify(provider: AIProviderId) {
    const key = apiKeys[provider].trim();
    const setting = settings.find((s) => s.provider === provider);

    if (!key && !setting?.hasApiKey) {
      Alert.alert("Error", "Enter an API key to verify");
      return;
    }

    setVerifying(provider);
    setVerifyMessage((m) => ({ ...m, [provider]: undefined }));

    try {
      const api = await createAuthenticatedClient();
      const result = await api.verifyAIProvider({
        provider,
        apiKey: key || undefined,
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
      Alert.alert("Verification failed", message);
    } finally {
      setVerifying(null);
    }
  }

  function remove(provider: AIProviderId) {
    Alert.alert(
      "Delete configuration",
      "Remove API key and settings? Recorded in history.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              const api = await createAuthenticatedClient();
              await api.deleteAIProviderSetting({ provider });
              await load();
            } catch (e) {
              Alert.alert(
                "Error",
                e instanceof Error ? e.message : "Failed to delete"
              );
            }
          },
        },
      ]
    );
  }

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>AI Providers</Text>
      <Text style={styles.subheading}>
        Keys stored encrypted in the database with change history.
      </Text>

      <Pressable
        style={styles.linkBtn}
        onPress={() => router.push("/ai-usage" as Href)}
      >
        <Text style={styles.linkBtnText}>Usage & billing →</Text>
      </Pressable>

      {settings.map((setting) => (
        <View key={setting.provider} style={styles.card}>
          <Pressable
            onPress={() =>
              setExpanded(
                expanded === setting.provider ? null : setting.provider
              )
            }
          >
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>{setting.name}</Text>
              <Text
                style={[
                  styles.badge,
                  setting.configured ? styles.badgeOk : styles.badgeOff,
                ]}
              >
                {setting.configured
                  ? setting.apiKeyHint
                  : setting.hasApiKey
                    ? "Off"
                    : "Missing"}
              </Text>
            </View>
          </Pressable>

          {expanded === setting.provider && (
            <View style={styles.form}>
              <TextInput
                style={styles.input}
                value={apiKeys[setting.provider]}
                onChangeText={(v) =>
                  setApiKeys({ ...apiKeys, [setting.provider]: v })
                }
                placeholder={
                  setting.hasApiKey
                    ? "New API key (optional)"
                    : "API key (required)"
                }
                placeholderTextColor={colors.muted}
                secureTextEntry
                autoCapitalize="none"
              />
              <TextInput
                style={[styles.input, styles.textArea]}
                value={notes[setting.provider]}
                onChangeText={(v) =>
                  setNotes({ ...notes, [setting.provider]: v })
                }
                placeholder="Notes"
                placeholderTextColor={colors.muted}
                multiline
              />
              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>Enabled</Text>
                <Switch
                  value={enabled[setting.provider]}
                  onValueChange={(v) =>
                    setEnabled({ ...enabled, [setting.provider]: v })
                  }
                />
              </View>
              <View style={styles.actions}>
                <Pressable
                  style={styles.saveBtn}
                  onPress={() => save(setting.provider)}
                  disabled={
                    saving === setting.provider ||
                    verifying === setting.provider
                  }
                >
                  <Text style={styles.saveBtnText}>
                    {saving === setting.provider ? "Saving..." : "Save"}
                  </Text>
                </Pressable>
                <Pressable
                  style={[
                    styles.verifyBtn,
                    (!apiKeys[setting.provider].trim() &&
                      !setting.hasApiKey) &&
                      styles.verifyBtnDisabled,
                  ]}
                  onPress={() => verify(setting.provider)}
                  disabled={
                    verifying === setting.provider ||
                    (!apiKeys[setting.provider].trim() && !setting.hasApiKey)
                  }
                >
                  <Text style={styles.verifyBtnText}>
                    {verifying === setting.provider ? "..." : "Verify"}
                  </Text>
                </Pressable>
                {setting.hasApiKey && (
                  <Pressable
                    style={styles.deleteBtn}
                    onPress={() => remove(setting.provider)}
                  >
                    <Text style={styles.deleteBtnText}>Delete</Text>
                  </Pressable>
                )}
              </View>

              {verifyMessage[setting.provider] ? (
                <Text
                  style={[
                    styles.verifyFeedback,
                    verifyMessage[setting.provider]?.includes("verified")
                      ? styles.verifyOk
                      : styles.verifyErr,
                  ]}
                >
                  {verifyMessage[setting.provider]}
                </Text>
              ) : null}

              <View style={styles.modelsSection}>
                <View style={styles.modelsHeader}>
                  <Text style={styles.modelsTitle}>
                    Models ({setting.models.length})
                  </Text>
                  {setting.lastVerifiedAt ? (
                    <Text style={styles.modelsMeta}>
                      Verified{" "}
                      {new Date(setting.lastVerifiedAt).toLocaleString()}
                    </Text>
                  ) : null}
                </View>
                {setting.models.length === 0 ? (
                  <Text style={styles.modelsEmpty}>
                    Verify your key to load models from the provider.
                  </Text>
                ) : (
                  setting.models.map((model) => (
                    <View key={model.id} style={styles.modelRow}>
                      <Text style={styles.modelId}>{model.id}</Text>
                      <Text style={styles.modelMeta}>
                        {model.name}
                        {model.contextWindow
                          ? ` · ${model.contextWindow.toLocaleString()} ctx`
                          : ""}
                      </Text>
                    </View>
                  ))
                )}
              </View>
            </View>
          )}
        </View>
      ))}

      <Text style={styles.historyTitle}>Change history</Text>
      {history.slice(0, 20).map((entry) => (
        <View key={entry.id} style={styles.historyRow}>
          <Text style={styles.historyMain}>
            {entry.provider} · {entry.action}
          </Text>
          <Text style={styles.historySub}>{entry.summary}</Text>
          <Text style={styles.historyMeta}>
            {new Date(entry.createdAt).toLocaleString()} · {entry.changedByName}
          </Text>
        </View>
      ))}

      <Link href="/settings" asChild>
        <Pressable style={styles.backLink}>
          <Text style={styles.linkBtnText}>← Agent configs</Text>
        </Pressable>
      </Link>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, paddingBottom: spacing.xl },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: colors.background,
  },
  heading: { fontSize: 20, fontWeight: "700", color: colors.foreground },
  subheading: { color: colors.muted, fontSize: 13, marginTop: 4, marginBottom: spacing.md },
  linkBtn: { marginBottom: spacing.md },
  linkBtnText: { color: colors.accent, fontSize: 13 },
  card: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    marginBottom: spacing.sm,
    backgroundColor: colors.surface,
    overflow: "hidden",
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    padding: spacing.md,
    alignItems: "center",
  },
  cardTitle: { color: colors.foreground, fontWeight: "600", fontSize: 16 },
  form: { padding: spacing.md, paddingTop: 0, gap: spacing.sm },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: spacing.sm,
    color: colors.foreground,
    backgroundColor: colors.background,
  },
  textArea: { minHeight: 64, textAlignVertical: "top" },
  switchRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  switchLabel: { color: colors.foreground },
  actions: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.sm },
  saveBtn: {
    flex: 1,
    backgroundColor: colors.accent,
    borderRadius: 8,
    padding: spacing.sm,
    alignItems: "center",
  },
  saveBtnText: { color: "#fff", fontWeight: "600" },
  verifyBtn: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: spacing.sm,
    paddingHorizontal: spacing.md,
    justifyContent: "center",
  },
  verifyBtnDisabled: { opacity: 0.4 },
  verifyBtnText: { color: colors.foreground, fontWeight: "600" },
  verifyFeedback: { fontSize: 12, marginTop: 4 },
  verifyOk: { color: "#86efac" },
  verifyErr: { color: "#fca5a5" },
  modelsSection: {
    marginTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
    gap: 6,
  },
  modelsHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.sm,
  },
  modelsTitle: { color: colors.foreground, fontWeight: "600", fontSize: 13 },
  modelsMeta: { color: colors.muted, fontSize: 10, flexShrink: 1 },
  modelsEmpty: { color: colors.muted, fontSize: 12 },
  modelRow: { gap: 2 },
  modelId: { color: colors.foreground, fontFamily: "Menlo", fontSize: 11 },
  modelMeta: { color: colors.muted, fontSize: 11 },
  deleteBtn: {
    borderWidth: 1,
    borderColor: "#fca5a5",
    borderRadius: 8,
    padding: spacing.sm,
    paddingHorizontal: spacing.md,
    justifyContent: "center",
  },
  deleteBtnText: { color: "#fca5a5" },
  badge: { fontSize: 11, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 },
  badgeOk: { backgroundColor: "rgba(34,197,94,0.2)", color: "#86efac" },
  badgeOff: { backgroundColor: "rgba(113,113,122,0.2)", color: colors.muted },
  historyTitle: {
    fontWeight: "600",
    color: colors.foreground,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  historyRow: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingVertical: spacing.sm,
  },
  historyMain: { color: colors.foreground, fontWeight: "600", fontSize: 13 },
  historySub: { color: colors.muted, fontSize: 12, marginTop: 2 },
  historyMeta: { color: colors.muted, fontSize: 11, marginTop: 2 },
  backLink: { marginTop: spacing.lg },
});
