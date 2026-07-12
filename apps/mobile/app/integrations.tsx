import { createAuthenticatedClient } from "@/lib/auth";
import type { GitHubRepo, IntegrationStatus } from "@myapp/shared";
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

export default function IntegrationsScreen() {
  const [status, setStatus] = useState<IntegrationStatus | null>(null);
  const [repos, setRepos] = useState<GitHubRepo[]>([]);
  const [vercelToken, setVercelToken] = useState("");
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const api = await createAuthenticatedClient();
      const s = await api.getIntegrations();
      setStatus(s);
      if (s.github.connected) {
        setRepos(await api.getGitHubRepos());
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

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>Integrations</Text>
      <Text style={styles.sub}>
        Connect GitHub repo and Vercel for AI dev + deploy.
      </Text>

      {error && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      <Text style={styles.section}>GitHub</Text>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>
          {status?.github.connected
            ? `@${status.github.username}`
            : "Not connected — sign in on Home"}
        </Text>
        {status?.repo && (
          <Text style={styles.cardDesc}>Repo: {status.repo.fullName}</Text>
        )}
        {repos.map((repo) => (
          <Pressable
            key={repo.id}
            style={[
              styles.repoBtn,
              status?.repo?.fullName === repo.fullName && styles.repoActive,
            ]}
            onPress={async () => {
              const api = await createAuthenticatedClient();
              await api.connectRepo({
                repoId: repo.id,
                owner: repo.owner,
                name: repo.name,
                fullName: repo.fullName,
                defaultBranch: repo.defaultBranch,
                url: repo.url,
              });
              load();
            }}
          >
            <Text style={styles.repoText}>{repo.fullName}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.section}>Vercel</Text>
      <View style={styles.card}>
        {status?.vercel.connected ? (
          <Text style={styles.cardDesc}>
            Connected — {status.vercel.projectName ?? "no project selected"}
          </Text>
        ) : (
          <>
            <TextInput
              style={styles.input}
              value={vercelToken}
              onChangeText={setVercelToken}
              placeholder="Vercel API token"
              placeholderTextColor={colors.muted}
              secureTextEntry
            />
            <Pressable
              style={styles.btn}
              onPress={async () => {
                const api = await createAuthenticatedClient();
                await api.connectVercel({ token: vercelToken });
                setVercelToken("");
                load();
              }}
            >
              <Text style={styles.btnText}>Connect Vercel</Text>
            </Pressable>
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg },
  centered: { flex: 1, justifyContent: "center", alignItems: "center" },
  heading: { color: colors.foreground, fontSize: 24, fontWeight: "700" },
  sub: { color: colors.muted, fontSize: 14, marginBottom: spacing.lg },
  section: {
    color: colors.foreground,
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
  cardTitle: { color: colors.foreground, fontWeight: "600" },
  cardDesc: { color: colors.muted, fontSize: 13, marginTop: 4 },
  repoBtn: {
    marginTop: spacing.sm,
    padding: spacing.sm,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  repoActive: { borderColor: colors.accent, backgroundColor: `${colors.accent}22` },
  repoText: { color: colors.foreground, fontSize: 13 },
  input: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: spacing.sm + 4,
    color: colors.foreground,
    marginBottom: spacing.sm,
  },
  btn: {
    backgroundColor: colors.accent,
    borderRadius: 10,
    padding: spacing.md,
    alignItems: "center",
  },
  btnText: { color: "#fff", fontWeight: "600" },
  errorBox: {
    backgroundColor: "rgba(248,113,113,0.15)",
    padding: spacing.sm,
    borderRadius: 8,
    marginBottom: spacing.md,
  },
  errorText: { color: colors.error, fontSize: 13 },
});
