import type { FinanceAnalysisReport } from "@myapp/shared";
import { colors, spacing } from "@/lib/theme";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { FinanceAnalysisView } from "./finance-analysis-view";

export function FinanceReportVersionCard({
  report,
  isLatest = false,
}: {
  report: FinanceAnalysisReport;
  isLatest?: boolean;
}) {
  const [open, setOpen] = useState(isLatest);

  return (
    <View style={styles.card}>
      <Pressable style={styles.header} onPress={() => setOpen(!open)}>
        <Text style={styles.title}>
          Report v{report.version}
          {report.version === 1 ? " · Original" : ""}
          {isLatest ? " · Latest" : ""}
        </Text>
        <Text style={styles.action}>{open ? "Hide" : "Show"}</Text>
      </Pressable>
      {open ? (
        <View style={styles.body}>
          {report.revisionNote && report.version > 1 ? (
            <Text style={styles.note}>{report.revisionNote}</Text>
          ) : null}
          <FinanceAnalysisView
            analysis={report.report}
            currency={report.currency}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderColor: "rgba(16,185,129,0.25)",
    borderRadius: 10,
    backgroundColor: "rgba(16,185,129,0.06)",
    overflow: "hidden",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
  },
  title: { color: "#6ee7b7", fontSize: 12, fontWeight: "600", flex: 1 },
  action: { color: colors.muted, fontSize: 11 },
  body: {
    borderTopWidth: 1,
    borderTopColor: "rgba(16,185,129,0.15)",
    padding: spacing.sm,
    gap: spacing.sm,
  },
  note: { color: "#bae6fd", fontSize: 12, lineHeight: 18 },
});
