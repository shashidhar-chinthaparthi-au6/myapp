import { createAuthenticatedClient } from "@/lib/auth";
import type { AIPreset, AIProviderId, ProviderInfo } from "@myapp/shared";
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
import { colors, spacing } from "@/lib/theme";

const emptyForm = {
  name: "",
  provider: "sarvam" as AIProviderId,
  model: "sarvam-30b",
  temperature: 0.5,
  isDefault: true,
};

export default function SettingsScreen() {
  const [providers, setProviders] = useState<ProviderInfo[]>([]);
  const [presets, setPresets] = useState<AIPreset[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const api = await createAuthenticatedClient();
      const [providerList, presetList] = await Promise.all([
        api.getProviders(),
        api.getPresets(),
      ]);
      setProviders(providerList);
      setPresets(presetList);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCreate() {
    if (!form.name.trim()) return;
    setSaving(true);
    setError(undefined);
    try {
      const api = await createAuthenticatedClient();
      await api.createPreset(form);
      setForm(emptyForm);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>AI Settings</Text>
      <Text style={styles.subheading}>
        Configure providers and save presets. Default: Sarvam AI.
      </Text>

      {error && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      <Text style={styles.sectionTitle}>Providers</Text>
      {providers.map((p) => (
        <View key={p.id} style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>{p.name}</Text>
            <Text
              style={[
                styles.status,
                { color: p.configured ? "#4ade80" : colors.muted },
              ]}
            >
              {p.configured ? "Ready" : "No API key"}
            </Text>
          </View>
          <Text style={styles.cardDesc}>
            {p.models.map((m) => m.id).join(", ")}
          </Text>
        </View>
      ))}

      <Text style={styles.sectionTitle}>New Preset</Text>
      <View style={styles.form}>
        <Text style={styles.label}>Name</Text>
        <TextInput
          style={styles.input}
          value={form.name}
          onChangeText={(name) => setForm({ ...form, name })}
          placeholder="e.g. Sarvam Fast"
          placeholderTextColor={colors.muted}
        />

        <Text style={styles.label}>Provider</Text>
        <View style={styles.chipRow}>
          {providers.map((p) => (
            <Pressable
              key={p.id}
              style={[
                styles.chip,
                form.provider === p.id && styles.chipActive,
              ]}
              onPress={() =>
                setForm({
                  ...form,
                  provider: p.id,
                  model: p.models[0]?.id ?? "",
                })
              }
            >
              <Text
                style={[
                  styles.chipText,
                  form.provider === p.id && styles.chipTextActive,
                ]}
              >
                {p.name}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>Model</Text>
        <View style={styles.chipRow}>
          {providers
            .find((p) => p.id === form.provider)
            ?.models.map((m) => (
              <Pressable
                key={m.id}
                style={[
                  styles.chip,
                  form.model === m.id && styles.chipActive,
                ]}
                onPress={() => setForm({ ...form, model: m.id })}
              >
                <Text
                  style={[
                    styles.chipText,
                    form.model === m.id && styles.chipTextActive,
                  ]}
                >
                  {m.name}
                </Text>
              </Pressable>
            ))}
        </View>

        <View style={styles.switchRow}>
          <Text style={styles.label}>Set as default</Text>
          <Switch
            value={form.isDefault}
            onValueChange={(isDefault) => setForm({ ...form, isDefault })}
            trackColor={{ true: colors.accent }}
          />
        </View>

        <Pressable
          style={[styles.saveButton, saving && styles.disabled]}
          onPress={handleCreate}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.saveText}>Save Preset</Text>
          )}
        </Pressable>
      </View>

      <Text style={styles.sectionTitle}>Saved Presets</Text>
      {presets.length === 0 ? (
        <Text style={styles.empty}>No presets yet.</Text>
      ) : (
        presets.map((p) => (
          <View key={p.id} style={styles.card}>
            <Text style={styles.cardTitle}>
              {p.name}
              {p.isDefault ? " (Default)" : ""}
            </Text>
            <Text style={styles.cardDesc}>
              {p.provider} / {p.model}
            </Text>
            <View style={styles.presetActions}>
              {!p.isDefault && (
                <Pressable onPress={async () => {
                  const api = await createAuthenticatedClient();
                  api.updatePreset(p.id, { isDefault: true }).then(load);
                }}>
                  <Text style={styles.link}>Set default</Text>
                </Pressable>
              )}
              <Pressable onPress={async () => {
                const api = await createAuthenticatedClient();
                api.deletePreset(p.id).then(load);
              }}>
                <Text style={styles.deleteLink}>Delete</Text>
              </Pressable>
            </View>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: spacing.xl * 2 },
  heading: {
    color: colors.foreground,
    fontSize: 24,
    fontWeight: "700",
    marginBottom: 4,
  },
  subheading: { color: colors.muted, fontSize: 14, marginBottom: spacing.lg },
  sectionTitle: {
    color: colors.foreground,
    fontSize: 16,
    fontWeight: "600",
    marginBottom: spacing.sm,
    marginTop: spacing.md,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  cardTitle: { color: colors.foreground, fontWeight: "600", fontSize: 15 },
  status: { fontSize: 12 },
  cardDesc: { color: colors.muted, fontSize: 12, marginTop: 4 },
  form: { marginBottom: spacing.lg },
  label: { color: colors.muted, fontSize: 13, marginBottom: 6, marginTop: spacing.sm },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: spacing.sm + 4,
    color: colors.foreground,
  },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  chip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  chipActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  chipText: { color: colors.muted, fontSize: 13 },
  chipTextActive: { color: "#fff" },
  switchRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: spacing.md,
  },
  saveButton: {
    backgroundColor: colors.accent,
    borderRadius: 10,
    padding: spacing.md,
    alignItems: "center",
    marginTop: spacing.lg,
  },
  saveText: { color: "#fff", fontWeight: "600" },
  disabled: { opacity: 0.5 },
  empty: { color: colors.muted, fontSize: 14 },
  presetActions: { flexDirection: "row", gap: spacing.md, marginTop: spacing.sm },
  link: { color: colors.accent, fontSize: 13 },
  deleteLink: { color: colors.error, fontSize: 13 },
  errorBox: {
    backgroundColor: "rgba(248,113,113,0.15)",
    padding: spacing.sm,
    borderRadius: 8,
    marginBottom: spacing.md,
  },
  errorText: { color: colors.error, fontSize: 13 },
});
