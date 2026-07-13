import type { FinanceMonthlyPlanItem } from "@myapp/shared";
import { colors, spacing } from "@/lib/theme";
import { StyleSheet, Text, View } from "react-native";

function formatMoney(currency: string, amount: number) {
  return `${currency} ${amount.toLocaleString()}`;
}

export function FinanceMonthlyPlanTable({
  rows,
  currency = "INR",
}: {
  rows: FinanceMonthlyPlanItem[];
  currency?: string;
}) {
  if (!rows.length) return null;

  const total = rows.reduce((sum, row) => sum + row.amount, 0);

  return (
    <View style={styles.table}>
      <View style={styles.headerRow}>
        <Text style={[styles.cell, styles.headerCell, styles.categoryCol]}>
          Category
        </Text>
        <Text style={[styles.cell, styles.headerCell, styles.amountCol]}>
          Amount
        </Text>
      </View>
      {rows.map((row, i) => (
        <View key={i} style={styles.dataRow}>
          <View style={styles.categoryCol}>
            <Text style={styles.categoryText}>{row.category}</Text>
            {row.note ? <Text style={styles.noteText}>{row.note}</Text> : null}
          </View>
          <Text style={[styles.cell, styles.amountCol, styles.amountText]}>
            {formatMoney(currency, row.amount)}
          </Text>
        </View>
      ))}
      <View style={styles.totalRow}>
        <Text style={[styles.cell, styles.categoryCol, styles.totalText]}>
          Total
        </Text>
        <Text style={[styles.cell, styles.amountCol, styles.totalAmount]}>
          {formatMoney(currency, total)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  table: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    overflow: "hidden",
    marginTop: 4,
  },
  headerRow: {
    flexDirection: "row",
    backgroundColor: colors.background,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  dataRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingVertical: 4,
    paddingHorizontal: spacing.sm,
  },
  totalRow: {
    flexDirection: "row",
    backgroundColor: colors.background,
    paddingVertical: 4,
    paddingHorizontal: spacing.sm,
  },
  cell: { fontSize: 11 },
  headerCell: { color: colors.muted, fontWeight: "600", padding: spacing.sm },
  categoryCol: { flex: 1 },
  amountCol: { width: 100, textAlign: "right" },
  categoryText: { color: colors.foreground, fontSize: 11 },
  noteText: { color: colors.muted, fontSize: 10, marginTop: 2 },
  amountText: { color: colors.foreground, fontSize: 11 },
  totalText: { color: colors.foreground, fontWeight: "600" },
  totalAmount: { color: "#6ee7b7", fontWeight: "600", fontSize: 11 },
});
