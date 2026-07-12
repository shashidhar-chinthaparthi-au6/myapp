import type { AIPreset } from "@myapp/shared";
import { getOutputTokenLimit } from "@myapp/shared";
import { colors, spacing } from "@/lib/theme";
import { StyleSheet, Text, View } from "react-native";

interface TokenUsageBarProps {
  preset: AIPreset | undefined;
  sessionTokens: number;
  lastRequestTokens?: number;
}

export function TokenUsageBar({
  preset,
  sessionTokens,
  lastRequestTokens,
}: TokenUsageBarProps) {
  const maxTokens = preset
    ? getOutputTokenLimit(preset.model, preset.maxTokens)
    : 4096;
  const pct = Math.min(100, Math.round((sessionTokens / maxTokens) * 100));

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <Text style={styles.meta}>
          {preset ? `${preset.provider}/${preset.model}` : "—"}
        </Text>
        <Text style={styles.meta}>Max {maxTokens.toLocaleString()}</Text>
      </View>
      <View style={styles.barRow}>
        <View style={styles.track}>
          <View
            style={[
              styles.fill,
              pct > 85 && styles.fillDanger,
              pct > 60 && pct <= 85 && styles.fillWarn,
              { width: `${pct}%` },
            ]}
          />
        </View>
        <Text style={styles.count}>
          {sessionTokens.toLocaleString()} / {maxTokens.toLocaleString()}
        </Text>
      </View>
      {lastRequestTokens !== undefined && (
        <Text style={styles.last}>Last: {lastRequestTokens.toLocaleString()}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: 4,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  meta: { color: colors.muted, fontSize: 11 },
  barRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  track: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.background,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    borderRadius: 3,
    backgroundColor: colors.accent,
  },
  fillWarn: { backgroundColor: colors.warning },
  fillDanger: { backgroundColor: colors.error },
  count: { color: colors.foreground, fontSize: 11 },
  last: { color: colors.muted, fontSize: 10 },
});
