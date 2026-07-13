import { createAuthenticatedClient } from "@/lib/auth";
import type {
  AgentCategory,
  AgentConfig,
  AIProviderId,
  ProviderInfo,
} from "@myapp/shared";
import { colors, spacing } from "@/lib/theme";
import { useRouter, type Href } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

export default function SettingsScreen() {
  const router = useRouter();
  const [providers, setProviders] = useState<ProviderInfo[]>([]);
  const [configs, setConfigs] = useState<AgentConfig[]>([]);
  const [filter, setFilter] = useState<AgentCategory>("personal");
  const [name, setName] = useState("");
  const [systemPrompt, setSystemPrompt] = useState("");
  const [providerId, setProviderId] = useState<AIProviderId>("sarvam");
  const [model, setModel] = useState("sarvam-30b");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();

  const load = useCallback(async () => {
    try {
      const api = await createAuthenticatedClient();
      const [providerList, configList] = await Promise.all([
        api.getProviders(),
        api.getAgentConfigs(),
      ]);
      setProviders(providerList);
      setConfigs(configList);
      const firstConfigured =
        providerList.find((p) => p.configured) ?? providerList[0];
      if (firstConfigured) {
        setProviderId(firstConfigured.id);
        setModel(firstConfigured.models[0]?.id ?? "");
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

  const selectedProvider = providers.find((p) => p.id === providerId);

  async function createConfig() {
    if (!name.trim()) return;
    if (selectedProvider && !selectedProvider.configured) {
      setError(
        `${selectedProvider.name} is not configured on the server. Add an API key in AI Providers.`
      );
      return;
    }
    try {
      const api = await createAuthenticatedClient();
      await api.createAgentConfig({
        name: name.trim(),
        provider: providerId,
        model,
        category: filter,
        systemPrompt: systemPrompt.trim() || undefined,
        temperature: 0.5,
      });
      setName("");
      setSystemPrompt("");
      await load();
      setError(undefined);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save");
    }
  }

  const filtered = configs.filter((c) => c.category === filter);

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>Agent Configurations</Text>
      <Text style={styles.subheading}>
        Switch Sarvam, OpenAI, or Anthropic per category.
      </Text>

      <Pressable
        style={styles.linkBtn}
        onPress={() => router.push("/ai-usage" as Href)}
      >
        <Text style={styles.linkBtnText}>Usage & billing →</Text>
      </Pressable>

      <Pressable
        style={styles.linkBtn}
        onPress={() => router.push("/ai-providers" as Href)}
      >
        <Text style={styles.linkBtnText}>View AI provider keys →</Text>
      </Pressable>

      <View style={styles.tabs}>
        {(["personal", "work", "finances", "health"] as AgentCategory[]).map((cat) => (
          <Pressable
            key={cat}
            style={[
              styles.tab,
              filter === cat &&
                (cat === "personal"
                  ? styles.tabPersonal
                  : cat === "work"
                    ? styles.tabWork
                    : styles.tabFinances),
            ]}
            onPress={() => setFilter(cat)}
          >
            <Text style={[styles.tabText, filter === cat && styles.tabTextActive]}>
              {cat.charAt(0).toUpperCase() + cat.slice(1)}
            </Text>
          </Pressable>
        ))}
      </View>

      {error && <Text style={styles.error}>{error}</Text>}

      <Text style={styles.label}>Provider</Text>
      <View style={styles.chips}>
        {providers.map((p) => (
          <Pressable
            key={p.id}
            style={[
              styles.chip,
              providerId === p.id && styles.chipActive,
              !p.configured && styles.chipDisabled,
            ]}
            onPress={() => {
              if (!p.configured) return;
              setProviderId(p.id);
              setModel(p.models[0]?.id ?? "");
            }}
          >
            <Text
              style={[
                styles.chipText,
                providerId === p.id && styles.chipTextActive,
              ]}
            >
              {p.name}
              {!p.configured ? " ✗" : ""}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.label}>Model</Text>
      <View style={styles.chips}>
        {selectedProvider?.models.map((m) => (
          <Pressable
            key={m.id}
            style={[styles.chip, model === m.id && styles.chipActive]}
            onPress={() => setModel(m.id)}
          >
            <Text
              style={[
                styles.chipText,
                model === m.id && styles.chipTextActive,
              ]}
            >
              {m.name}
            </Text>
          </Pressable>
        ))}
      </View>

      <TextInput
        style={styles.input}
        value={name}
        onChangeText={setName}
        placeholder="Agent name"
        placeholderTextColor={colors.muted}
      />
      <TextInput
        style={[styles.input, styles.textarea]}
        value={systemPrompt}
        onChangeText={setSystemPrompt}
        placeholder="System prompt (optional)"
        placeholderTextColor={colors.muted}
        multiline
      />
      <Pressable style={styles.saveBtn} onPress={createConfig}>
        <Text style={styles.saveBtnText}>Save {filter} agent</Text>
      </Pressable>

      <Text style={styles.listTitle}>{filter} agents ({filtered.length})</Text>
      {filtered.map((c) => (
        <View key={c.id} style={styles.card}>
          <Text style={styles.cardTitle}>
            {c.name}
            {c.isDefault ? " (default)" : ""}
          </Text>
          <Text style={styles.cardMeta}>
            {c.provider} / {c.model}
          </Text>
        </View>
      ))}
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
  heading: {
    fontSize: 20,
    fontWeight: "700",
    color: colors.foreground,
  },
  subheading: {
    color: colors.muted,
    fontSize: 13,
    marginTop: 4,
    marginBottom: spacing.sm,
  },
  linkBtn: {
    alignSelf: "flex-start",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: spacing.sm,
    paddingVertical: 8,
    marginBottom: spacing.md,
  },
  linkBtnText: { color: colors.foreground, fontSize: 12 },
  tabs: {
    flexDirection: "row",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
    marginBottom: spacing.md,
  },
  tab: { flex: 1, paddingVertical: spacing.sm, alignItems: "center" },
  tabPersonal: { backgroundColor: "#4f46e5" },
  tabWork: { backgroundColor: "#d97706" },
  tabFinances: { backgroundColor: "#059669" },
  tabText: { color: colors.muted, fontWeight: "600", fontSize: 11 },
  tabTextActive: { color: "#fff" },
  label: {
    color: colors.muted,
    fontSize: 12,
    marginBottom: spacing.sm,
    marginTop: spacing.sm,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  chip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
  },
  chipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipDisabled: { opacity: 0.45 },
  chipText: { color: colors.foreground, fontSize: 12 },
  chipTextActive: { color: "#fff", fontWeight: "600" },
  error: { color: colors.error, marginBottom: spacing.sm },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: spacing.sm,
    color: colors.foreground,
    marginBottom: spacing.sm,
  },
  textarea: { minHeight: 80, textAlignVertical: "top" },
  saveBtn: {
    backgroundColor: colors.accent,
    borderRadius: 8,
    padding: spacing.md,
    alignItems: "center",
    marginBottom: spacing.lg,
  },
  saveBtnText: { color: "#fff", fontWeight: "600" },
  listTitle: { fontWeight: "600", color: colors.foreground, marginBottom: spacing.sm },
  card: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: spacing.md,
    marginBottom: spacing.sm,
    backgroundColor: colors.surface,
  },
  cardTitle: { color: colors.foreground, fontWeight: "600" },
  cardMeta: { color: colors.muted, fontSize: 12, marginTop: 4 },
});
