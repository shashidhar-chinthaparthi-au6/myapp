import { createAuthenticatedClient } from "@/lib/auth";
import type { AgentRun } from "@myapp/shared";
import { colors, spacing } from "@/lib/theme";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

export default function AgentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [run, setRun] = useState<AgentRun | null>(null);
  const [error, setError] = useState<string>();
  const [acting, setActing] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const api = await createAuthenticatedClient();
      setRun(await api.getAgentRun(id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    }
  }, [id]);

  useEffect(() => {
    load();
    const interval = setInterval(load, 3000);
    return () => clearInterval(interval);
  }, [load]);

  if (!run && !error) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Pressable onPress={() => router.back()}>
        <Text style={styles.back}>← Back</Text>
      </Pressable>

      <Text style={styles.heading}>Agent Run</Text>
      {run && (
        <>
          <Text style={styles.status}>{run.status.replace("_", " ")}</Text>
          <Text style={styles.prompt}>{run.prompt}</Text>

          {run.diffSummary && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Summary</Text>
              <Text style={styles.cardDesc}>{run.diffSummary}</Text>
            </View>
          )}

          {run.status === "awaiting_approval" && (
            <View style={styles.actions}>
              <Pressable
                style={styles.approveBtn}
                disabled={acting}
                onPress={async () => {
                  setActing(true);
                  try {
                    const api = await createAuthenticatedClient();
                    setRun(await api.approveAgentRun(id!));
                  } catch (e) {
                    setError(e instanceof Error ? e.message : "Failed");
                  } finally {
                    setActing(false);
                  }
                }}
              >
                <Text style={styles.btnText}>Approve & Push</Text>
              </Pressable>
              <Pressable
                style={styles.rejectBtn}
                disabled={acting}
                onPress={async () => {
                  setActing(true);
                  try {
                    const api = await createAuthenticatedClient();
                    setRun(await api.rejectAgentRun(id!));
                  } catch (e) {
                    setError(e instanceof Error ? e.message : "Failed");
                  } finally {
                    setActing(false);
                  }
                }}
              >
                <Text style={styles.rejectText}>Reject</Text>
              </Pressable>
            </View>
          )}

          {run.deployUrl && (
            <Text style={styles.deploy}>Deployed: {run.deployUrl}</Text>
          )}

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Logs</Text>
            {run.logs.map((log, i) => (
              <Text key={i} style={styles.log}>
                {log}
              </Text>
            ))}
          </View>
        </>
      )}

      {error && <Text style={styles.errorText}>{error}</Text>}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg },
  centered: { flex: 1, justifyContent: "center", alignItems: "center" },
  back: { color: colors.muted, marginBottom: spacing.md },
  heading: { color: colors.foreground, fontSize: 22, fontWeight: "700" },
  status: { color: colors.accent, fontSize: 13, marginVertical: spacing.sm },
  prompt: { color: colors.muted, marginBottom: spacing.lg },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  cardTitle: { color: colors.foreground, fontWeight: "600", marginBottom: 4 },
  cardDesc: { color: colors.muted, fontSize: 13 },
  actions: { flexDirection: "row", gap: spacing.sm, marginBottom: spacing.md },
  approveBtn: {
    flex: 1,
    backgroundColor: "#16a34a",
    borderRadius: 10,
    padding: spacing.md,
    alignItems: "center",
  },
  rejectBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.error,
    borderRadius: 10,
    padding: spacing.md,
    alignItems: "center",
  },
  btnText: { color: "#fff", fontWeight: "600" },
  rejectText: { color: colors.error },
  deploy: { color: colors.accent, marginBottom: spacing.md },
  log: { color: colors.muted, fontSize: 11, fontFamily: "monospace" },
  errorText: { color: colors.error },
});
