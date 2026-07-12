import { createAuthenticatedClient } from "@/lib/auth";
import type { AgentConfig, AIProviderId, ProviderInfo, TodoCategory } from "@myapp/shared";
import { colors, spacing } from "@/lib/theme";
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
  const [providers, setProviders] = useState<ProviderInfo[]>([]);
  const [configs, setConfigs] = useState<AgentConfig[]>([]);
  const [filter, setFilter] = useState<TodoCategory>("personal");
  const [name, setName] = useState("");
  const [systemPrompt, setSystemPrompt] = useState("");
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
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function createConfig() {
    if (!name.trim()) return;
    try {
      const api = await createAuthenticatedClient();
      const provider = providers[0];
      await api.createAgentConfig({
        name: name.trim(),
        provider: (provider?.id ?? "sarvam") as AIProviderId,
        model: provider?.models[0]?.id ?? "sarvam-30b",
        category: filter,
        systemPrompt: systemPrompt.trim() || undefined,
        temperature: 0.5,
      });
      setName("");
      setSystemPrompt("");
      await load();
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

      <View style={styles.tabs}>
        {(["personal", "work"] as TodoCategory[]).map((cat) => (
          <Pressable
            key={cat}
            style={[
              styles.tab,
              filter === cat &&
                (cat === "personal" ? styles.tabPersonal : styles.tabWork),
            ]}
            onPress={() => setFilter(cat)}
          >
            <Text style={[styles.tabText, filter === cat && styles.tabTextActive]}>
              {cat === "personal" ? "Personal" : "Work"}
            </Text>
          </Pressable>
        ))}
      </View>

      {error && <Text style={styles.error}>{error}</Text>}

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
  content: { padding: spacing.md },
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
    marginBottom: spacing.md,
  },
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
  tabText: { color: colors.muted, fontWeight: "600", textTransform: "capitalize" },
  tabTextActive: { color: "#fff" },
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
