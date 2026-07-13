import type { HealthAdviceResponse } from "@myapp/shared";
import { colors } from "@/lib/theme";
import { ScrollView, StyleSheet, Text, View } from "react-native";

function BulletList({ items }: { items: string[] }) {
  return (
    <View style={styles.bullets}>
      {items.map((item, i) => (
        <Text key={i} style={styles.bullet}>
          • {item}
        </Text>
      ))}
    </View>
  );
}

export function HealthAnalysisView({
  analysis,
}: {
  analysis: HealthAdviceResponse;
}) {
  if (analysis.type === "message") {
    return <Text style={styles.muted}>{analysis.message}</Text>;
  }

  return (
    <ScrollView style={styles.container}>
      {analysis.wellnessScore != null && (
        <Text style={styles.score}>
          Wellness score: {analysis.wellnessScore}/100
        </Text>
      )}
      {analysis.summary ? (
        <Text style={styles.summary}>{analysis.summary}</Text>
      ) : null}
      {analysis.missingItems?.length ? (
        <>
          <Text style={styles.sectionTitle}>Missing data</Text>
          <BulletList items={analysis.missingItems} />
        </>
      ) : null}
      {analysis.gaps?.length ? (
        <>
          <Text style={styles.sectionTitle}>Care gaps</Text>
          <BulletList items={analysis.gaps} />
        </>
      ) : null}
      {analysis.priorities?.length ? (
        <>
          <Text style={styles.sectionTitle}>Priorities</Text>
          <BulletList items={analysis.priorities} />
        </>
      ) : null}
      {analysis.actionItems?.length ? (
        <>
          <Text style={styles.sectionTitle}>Action items</Text>
          <BulletList items={analysis.actionItems} />
        </>
      ) : null}
      {analysis.tips?.length ? (
        <>
          <Text style={styles.sectionTitle}>Tips</Text>
          <BulletList items={analysis.tips} />
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { maxHeight: 360 },
  score: { color: colors.foreground, fontWeight: "700", marginBottom: 8 },
  summary: { color: colors.foreground, marginBottom: 12, lineHeight: 20 },
  sectionTitle: {
    color: "#7dd3fc",
    fontWeight: "600",
    marginTop: 8,
    marginBottom: 4,
  },
  bullets: { gap: 4, marginBottom: 8 },
  bullet: { color: colors.muted, fontSize: 13, lineHeight: 18 },
  muted: { color: colors.muted, fontSize: 13 },
});
