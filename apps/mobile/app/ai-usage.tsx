import { createAuthenticatedClient } from "@/lib/auth";
import type { AIProviderId, AIUsageSummary } from "@myapp/shared";
import { colors, spacing } from "@/lib/theme";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

const NAMES: Record<AIProviderId, string> = {
  sarvam: "Sarvam AI",
  openai: "OpenAI",
  anthropic: "Anthropic",
};

export default function AIUsageScreen() {
  const [summary, setSummary] = useState<AIUsageSummary>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();

  const load = useCallback(async () => {
    try {
      const api = await createAuthenticatedClient();
      setSummary(await api.getAIUsage());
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

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Usage & Billing</Text>
      <Text style={styles.subtitle}>
        Period {summary?.period} · Resets{" "}
        {summary ? new Date(summary.resetsAt).toLocaleDateString() : "—"}
      </Text>

      {error && <Text style={styles.error}>{error}</Text>}

      {summary && (
        <>
          <View style={styles.totals}>
            <View style={styles.totalCard}>
              <Text style={styles.totalLabel}>Total tokens</Text>
              <Text style={styles.totalValue}>
                {summary.totalTokens.toLocaleString()}
              </Text>
            </View>
            <View style={styles.totalCard}>
              <Text style={styles.totalLabel}>Est. cost (USD)</Text>
              <Text style={styles.totalValue}>
                ${summary.totalCostUsd.toFixed(4)}
              </Text>
            </View>
          </View>

          {summary.providers.map((p) => (
            <View key={p.provider} style={styles.card}>
              <Text style={styles.cardTitle}>{NAMES[p.provider]}</Text>
              <Text style={styles.row}>
                Requests: {p.requestCount}
              </Text>
              <Text style={styles.row}>
                Tokens: {p.totalTokens.toLocaleString()} /{" "}
                {p.limits.monthlyTokenLimit.toLocaleString()}
              </Text>
              <Text style={styles.row}>
                Cost: ${p.estimatedCostUsd.toFixed(4)}
                {p.limits.monthlyCostLimitUsd
                  ? ` / $${p.limits.monthlyCostLimitUsd.toFixed(2)}`
                  : ""}
              </Text>
              <View style={styles.barTrack}>
                <View
                  style={[
                    styles.barFill,
                    {
                      width: `${Math.min(100, p.tokenLimitPercent)}%`,
                      backgroundColor:
                        p.isOverTokenLimit ? "#f59e0b" : colors.accent,
                    },
                  ]}
                />
              </View>
              {(p.isOverTokenLimit || p.isOverCostLimit) && (
                <Text style={styles.warn}>Limit reached</Text>
              )}
            </View>
          ))}

          <Text style={styles.logTitle}>Recent requests</Text>
          {summary.recentLogs.length === 0 ? (
            <Text style={styles.muted}>No requests yet.</Text>
          ) : (
            summary.recentLogs.map((log) => (
              <View key={log.id} style={styles.logRow}>
                <Text style={styles.logMain}>
                  {NAMES[log.provider]} · {log.feature}
                </Text>
                <Text style={styles.logMeta}>
                  {log.totalTokens.toLocaleString()} tokens · $
                  {log.estimatedCostUsd.toFixed(6)}
                </Text>
              </View>
            ))
          )}
        </>
      )}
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
  title: { fontSize: 22, fontWeight: "700", color: colors.foreground },
  subtitle: { color: colors.muted, fontSize: 13, marginTop: 4, marginBottom: spacing.md },
  error: { color: colors.error, marginBottom: spacing.sm },
  totals: { flexDirection: "row", gap: spacing.sm, marginBottom: spacing.md },
  totalCard: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: spacing.sm,
    backgroundColor: colors.surface,
  },
  totalLabel: { color: colors.muted, fontSize: 11 },
  totalValue: { color: colors.foreground, fontWeight: "700", marginTop: 4 },
  card: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: spacing.md,
    marginBottom: spacing.sm,
    backgroundColor: colors.surface,
  },
  cardTitle: { fontWeight: "600", color: colors.foreground, marginBottom: spacing.sm },
  row: { color: colors.muted, fontSize: 13, marginBottom: 4 },
  barTrack: {
    height: 6,
    backgroundColor: colors.background,
    borderRadius: 999,
    marginTop: spacing.sm,
    overflow: "hidden",
  },
  barFill: { height: "100%", borderRadius: 999 },
  warn: { color: "#fbbf24", fontSize: 12, marginTop: spacing.sm },
  logTitle: {
    fontWeight: "600",
    color: colors.foreground,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  muted: { color: colors.muted, fontSize: 13 },
  logRow: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingVertical: spacing.sm,
  },
  logMain: { color: colors.foreground, fontSize: 13 },
  logMeta: { color: colors.muted, fontSize: 11, marginTop: 2 },
});
