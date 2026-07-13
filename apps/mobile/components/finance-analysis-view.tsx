import type { FinanceAdviceResponse } from "@myapp/shared";
import { colors, spacing } from "@/lib/theme";
import { ScrollView, StyleSheet, Text, View } from "react-native";

function formatMoney(currency: string, amount: number) {
  return `${currency} ${amount.toLocaleString()}`;
}

function Section({
  title,
  color = colors.foreground,
  children,
}: {
  title: string;
  color?: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color }]}>{title}</Text>
      {children}
    </View>
  );
}

function Bullets({ items }: { items: string[] }) {
  return (
    <View style={styles.bullets}>
      {items.map((item, i) => (
        <Text key={i} style={styles.bulletItem}>
          • {item}
        </Text>
      ))}
    </View>
  );
}

export function FinanceAnalysisView({
  analysis,
  currency = "INR",
}: {
  analysis: FinanceAdviceResponse;
  currency?: string;
}) {
  if (analysis.type === "message") {
    return <Text style={styles.message}>{analysis.message}</Text>;
  }

  const score = analysis.healthScore;
  const scoreColor =
    score == null
      ? colors.muted
      : score >= 70
        ? "#86efac"
        : score >= 40
          ? "#fcd34d"
          : "#fca5a5";

  return (
    <ScrollView style={styles.container} nestedScrollEnabled>
      {score != null && (
        <View style={styles.scoreRow}>
          <View style={[styles.scoreCircle, { borderColor: scoreColor }]}>
            <Text style={[styles.scoreValue, { color: scoreColor }]}>
              {score}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.scoreLabel}>Financial health score</Text>
            <Text style={styles.scoreSub}>
              Debt, savings, insurance & investments
            </Text>
          </View>
        </View>
      )}

      {analysis.summary ? (
        <Text style={styles.summary}>{analysis.summary}</Text>
      ) : null}

      {analysis.missingItems?.length ? (
        <Section title="Missing items — add these" color="#fcd34d">
          <Bullets items={analysis.missingItems} />
        </Section>
      ) : null}

      {analysis.gaps?.length ? (
        <Section title="Gaps & risks" color="#fcd34d">
          <Bullets items={analysis.gaps} />
        </Section>
      ) : null}

      {analysis.priorities?.length ? (
        <Section title="Top priorities" color="#86efac">
          <Bullets items={analysis.priorities} />
        </Section>
      ) : null}

      {analysis.monthlyPlan?.length ? (
        <Section title="Monthly budget plan" color="#7dd3fc">
          {analysis.monthlyPlan.map((row, i) => (
            <View key={i} style={styles.planRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.planCategory}>{row.category}</Text>
                {row.note ? (
                  <Text style={styles.planNote}>{row.note}</Text>
                ) : null}
              </View>
              <Text style={styles.planAmount}>
                {formatMoney(currency, row.amount)}
                {row.percentage != null ? ` (${row.percentage}%)` : ""}
              </Text>
            </View>
          ))}
        </Section>
      ) : null}

      {analysis.savingsPlan?.length ? (
        <Section title="Savings plan" color="#86efac">
          <Bullets items={analysis.savingsPlan} />
        </Section>
      ) : null}

      {analysis.tripPlans?.length ? (
        <Section title="Domestic trip ideas" color="#c4b5fd">
          {analysis.tripPlans.map((trip, i) => (
            <View key={i} style={styles.tripCard}>
              <View style={styles.tripHeader}>
                <Text style={styles.tripDest}>{trip.destination}</Text>
                <Text style={styles.tripBudget}>
                  {formatMoney(currency, trip.estimatedBudget)}
                </Text>
              </View>
              <Text style={styles.tripMeta}>
                {trip.timeframe}
                {trip.note ? ` · ${trip.note}` : ""}
              </Text>
            </View>
          ))}
        </Section>
      ) : null}

      {analysis.lifePlanning?.length ? (
        <Section title="Life planning" color="#c4b5fd">
          <Bullets items={analysis.lifePlanning} />
        </Section>
      ) : null}

      {analysis.actionItems?.length ? (
        <Section title="Action items">
          <Bullets items={analysis.actionItems} />
        </Section>
      ) : null}

      {analysis.tips?.length ? (
        <Section title="Tips">
          <Bullets items={analysis.tips} />
        </Section>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { maxHeight: 420 },
  message: { color: colors.muted, fontSize: 13, lineHeight: 18 },
  scoreRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  scoreCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2,
    justifyContent: "center",
    alignItems: "center",
  },
  scoreValue: { fontSize: 18, fontWeight: "700" },
  scoreLabel: { color: colors.foreground, fontWeight: "600", fontSize: 13 },
  scoreSub: { color: colors.muted, fontSize: 11, marginTop: 2 },
  summary: {
    color: colors.foreground,
    fontSize: 13,
    lineHeight: 18,
    marginBottom: spacing.sm,
  },
  section: { marginBottom: spacing.sm },
  sectionTitle: { fontWeight: "600", fontSize: 13, marginBottom: 4 },
  bullets: { gap: 4 },
  bulletItem: { color: colors.muted, fontSize: 12, lineHeight: 17 },
  planRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingVertical: 6,
    gap: spacing.sm,
  },
  planCategory: { color: colors.foreground, fontSize: 12, fontWeight: "500" },
  planNote: { color: colors.muted, fontSize: 10, marginTop: 2 },
  planAmount: { color: "#86efac", fontSize: 12, fontWeight: "600" },
  tripCard: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: spacing.sm,
    marginBottom: 6,
    backgroundColor: colors.background,
  },
  tripHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  tripDest: { color: colors.foreground, fontWeight: "600", fontSize: 13 },
  tripBudget: { color: "#86efac", fontSize: 12, fontWeight: "600" },
  tripMeta: { color: colors.muted, fontSize: 11, marginTop: 4 },
});
