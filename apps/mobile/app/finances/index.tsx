import { createAuthenticatedClient } from "@/lib/auth";
import { FinanceAdvicePanel } from "@/components/finance-advice-panel";
import { FinanceGoalsPanel } from "@/components/finance-goals-panel";
import { isUsageLimitError } from "@myapp/shared";
import type {
  CreateFinanceItemInput,
  DebtCategory,
  FinanceAnalysisReport,
  FinanceAnalysisReportSummary,
  FinanceItem,
  FinanceOverview,
  InvestmentCategory,
  RecordDebtPaymentInput,
  UpdateFinanceItemInput,
} from "@myapp/shared";
import { colors, spacing } from "@/lib/theme";
import { useRouter, type Href } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

type FinanceTab =
  | "overview"
  | "salary"
  | "debts"
  | "cards"
  | "monthly"
  | "investments"
  | "goals"
  | "reports";

function formatMoney(currency: string, amount: number) {
  return `${currency} ${amount.toLocaleString()}`;
}

function parseOptionalRate(value: string): number | undefined {
  const trimmed = value.trim();
  if (!trimmed || trimmed === ".") return undefined;
  const parsed = Number.parseFloat(trimmed);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function getEmptyItemForm(
  tab: FinanceTab,
  debtSubTab: DebtCategory,
  investmentSubTab: InvestmentCategory
): CreateFinanceItemInput {
  return {
    type:
      tab === "monthly"
        ? "monthly_expense"
        : tab === "cards"
          ? "credit_card"
          : tab === "debts"
            ? "debt"
            : "investment",
    debtCategory: debtSubTab,
    investmentCategory: investmentSubTab,
    name: "",
    amount: 0,
    notes: "",
  };
}

function buildUpdatePayload(
  tab: FinanceTab,
  itemForm: CreateFinanceItemInput,
  debtSubTab: DebtCategory,
  investmentSubTab: InvestmentCategory,
  interestRate?: number,
  expectedReturn?: number
): UpdateFinanceItemInput {
  const base = {
    name: itemForm.name.trim(),
    amount: itemForm.amount,
    notes: itemForm.notes ?? "",
  };

  if (tab === "monthly") return base;

  if (tab === "cards") {
    return {
      ...base,
      creditLimit: itemForm.creditLimit,
      interestRate,
      monthlyPayment: itemForm.monthlyPayment,
    };
  }

  if (tab === "debts") {
    return {
      ...base,
      monthlyPayment: itemForm.monthlyPayment,
      ...(debtSubTab === "bank_emi"
        ? {
            interestRate,
            startDate: itemForm.startDate,
            endDate: itemForm.endDate,
          }
        : {}),
    };
  }

  return {
    ...base,
    expectedReturn,
    ...(investmentSubTab === "insurance" || investmentSubTab === "sip"
      ? { monthlyPayment: itemForm.monthlyPayment }
      : {}),
  };
}

function formatReportDate(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function paymentStatusLabel(status?: FinanceItem["paymentStatus"]) {
  switch (status) {
    case "fully_paid":
      return "Fully paid";
    case "partially_paid":
      return "Partially paid";
    default:
      return "Active";
  }
}

export default function FinancesScreen() {
  const router = useRouter();
  const [tab, setTab] = useState<FinanceTab>("overview");
  const [investmentSubTab, setInvestmentSubTab] =
    useState<InvestmentCategory>("other");
  const [debtSubTab, setDebtSubTab] = useState<DebtCategory>("bank_emi");
  const [overview, setOverview] = useState<FinanceOverview>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [savingPaymentId, setSavingPaymentId] = useState<string>();
  const [analyzing, setAnalyzing] = useState(false);
  const [reports, setReports] = useState<FinanceAnalysisReportSummary[]>([]);
  const [reportsLoading, setReportsLoading] = useState(false);
  const [selectedReport, setSelectedReport] = useState<FinanceAnalysisReport>();
  const [selectedReportId, setSelectedReportId] = useState<string>();
  const [coachOpen, setCoachOpen] = useState(false);
  const [goalsRefreshKey, setGoalsRefreshKey] = useState(0);

  const [salary, setSalary] = useState("");
  const [currency, setCurrency] = useState("INR");
  const [salaryNotes, setSalaryNotes] = useState("");

  const [itemForm, setItemForm] = useState<CreateFinanceItemInput>({
    type: "debt",
    debtCategory: "bank_emi",
    investmentCategory: "other",
    name: "",
    amount: 0,
    notes: "",
  });
  const [interestRateInput, setInterestRateInput] = useState("");
  const [expectedReturnInput, setExpectedReturnInput] = useState("");
  const [editingItemId, setEditingItemId] = useState<string>();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const api = await createAuthenticatedClient();
      const data = await api.getFinanceOverview();
      setOverview(data);
      setSalary(String(data.profile.monthlySalary || ""));
      setCurrency(data.profile.currency || "INR");
      setSalaryNotes(data.profile.salaryNotes || "");
      setError(undefined);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadReports = useCallback(async () => {
    setReportsLoading(true);
    try {
      const api = await createAuthenticatedClient();
      const data = await api.getFinanceAnalysisReports();
      setReports(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load reports");
    } finally {
      setReportsLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (tab === "reports") {
      loadReports();
    }
  }, [tab, loadReports]);

  useEffect(() => {
    setEditingItemId(undefined);
    setItemForm(getEmptyItemForm(tab, debtSubTab, investmentSubTab));
    setInterestRateInput("");
    setExpectedReturnInput("");
  }, [tab]);

  useEffect(() => {
    if (editingItemId) return;
    setItemForm(getEmptyItemForm(tab, debtSubTab, investmentSubTab));
    setInterestRateInput("");
    setExpectedReturnInput("");
  }, [debtSubTab, investmentSubTab, editingItemId, tab]);

  function cancelEdit() {
    setEditingItemId(undefined);
    setItemForm(getEmptyItemForm(tab, debtSubTab, investmentSubTab));
    setInterestRateInput("");
    setExpectedReturnInput("");
  }

  function startEditItem(item: FinanceItem) {
    setEditingItemId(item.id);
    setItemForm({
      type: item.type,
      debtCategory: item.debtCategory ?? "bank_emi",
      investmentCategory: item.investmentCategory ?? "other",
      name: item.name,
      amount: item.amount,
      notes: item.notes,
      creditLimit: item.creditLimit,
      monthlyPayment: item.monthlyPayment,
      startDate: item.startDate,
      endDate: item.endDate,
    });
    setInterestRateInput(
      item.interestRate != null ? String(item.interestRate) : ""
    );
    setExpectedReturnInput(
      item.expectedReturn != null ? String(item.expectedReturn) : ""
    );
    if (item.type === "debt" && item.debtCategory) {
      setDebtSubTab(item.debtCategory);
    }
    if (item.type === "investment" && item.investmentCategory) {
      setInvestmentSubTab(item.investmentCategory);
    }
  }

  async function saveSalary() {
    setSaving(true);
    try {
      const api = await createAuthenticatedClient();
      await api.upsertFinanceProfile({
        monthlySalary: Number(salary) || 0,
        currency,
        salaryNotes,
      });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  async function saveItem() {
    if (!itemForm.name.trim()) return;
    setSaving(true);
    try {
      const api = await createAuthenticatedClient();
      if (editingItemId) {
        await api.updateFinanceItem(
          editingItemId,
          buildUpdatePayload(
            tab,
            itemForm,
            debtSubTab,
            investmentSubTab,
            parseOptionalRate(interestRateInput),
            parseOptionalRate(expectedReturnInput)
          )
        );
        cancelEdit();
      } else {
        const payload: CreateFinanceItemInput =
          tab === "monthly"
            ? {
                type: "monthly_expense",
                name: itemForm.name.trim(),
                amount: itemForm.amount,
                notes: itemForm.notes ?? "",
              }
            : tab === "cards"
              ? {
                  type: "credit_card",
                  name: itemForm.name.trim(),
                  amount: itemForm.amount,
                  notes: itemForm.notes ?? "",
                  creditLimit: itemForm.creditLimit,
                  interestRate: parseOptionalRate(interestRateInput),
                  monthlyPayment: itemForm.monthlyPayment,
                }
            : tab === "debts"
            ? {
                type: "debt",
                debtCategory: debtSubTab,
                name: itemForm.name.trim(),
                amount: itemForm.amount,
                notes: itemForm.notes ?? "",
                monthlyPayment: itemForm.monthlyPayment,
                ...(debtSubTab === "bank_emi"
                  ? {
                      interestRate: parseOptionalRate(interestRateInput),
                      startDate: itemForm.startDate,
                      endDate: itemForm.endDate,
                    }
                  : {}),
              }
            : {
                type: "investment",
                investmentCategory: investmentSubTab,
                name: itemForm.name.trim(),
                amount: itemForm.amount,
                notes: itemForm.notes ?? "",
                expectedReturn: parseOptionalRate(expectedReturnInput),
                ...(investmentSubTab === "insurance" || investmentSubTab === "sip"
                  ? { monthlyPayment: itemForm.monthlyPayment }
                  : {}),
              };

        await api.createFinanceItem(payload);
        cancelEdit();
      }
      await load();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : editingItemId
            ? "Failed to update"
            : "Failed to add"
      );
    } finally {
      setSaving(false);
    }
  }

  async function runAnalysis() {
    setAnalyzing(true);
    setError(undefined);
    try {
      const api = await createAuthenticatedClient();
      const saved = await api.analyzeFinances();
      setSelectedReport(saved);
      setSelectedReportId(saved.id);
      setTab("reports");
      setCoachOpen(true);
      await loadReports();
    } catch (e) {
      if (isUsageLimitError(e)) {
        Alert.alert(
          "Usage limit reached",
          e.message,
          [
            { text: "Dismiss", style: "cancel" },
            {
              text: "View usage",
              onPress: () => router.push("/ai-usage" as Href),
            },
          ]
        );
      } else {
        setError(e instanceof Error ? e.message : "Analysis failed");
      }
    } finally {
      setAnalyzing(false);
    }
  }

  async function openReport(id: string) {
    setSelectedReportId(id);
    setSelectedReport(undefined);
    try {
      const api = await createAuthenticatedClient();
      const report = await api.getFinanceAnalysisReport(id);
      setSelectedReport(report);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load report");
    }
  }

  async function deleteReport(id: string) {
    const summary = reports.find((report) => report.id === id);
    const versionCount = summary?.versionCount ?? 1;
    Alert.alert(
      "Delete report",
      versionCount > 1
        ? `Remove this report and all ${versionCount} versions? Chat history will also be removed.`
        : "Remove this saved analysis and its chat history?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              const api = await createAuthenticatedClient();
              await api.deleteFinanceAnalysisReport(id);
              const rootId = summary?.rootReportId ?? id;
              if (
                selectedReportId === id ||
                selectedReport?.rootReportId === rootId ||
                selectedReport?.id === id
              ) {
                setSelectedReport(undefined);
                setSelectedReportId(undefined);
              }
              await loadReports();
            } catch (e) {
              setError(e instanceof Error ? e.message : "Failed to delete report");
            }
          },
        },
      ]
    );
  }

  async function deleteItem(id: string) {
    try {
      const api = await createAuthenticatedClient();
      await api.deleteFinanceItem(id);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to delete");
    }
  }

  async function recordPayment(id: string, input: RecordDebtPaymentInput) {
    setSavingPaymentId(id);
    setError(undefined);
    try {
      const api = await createAuthenticatedClient();
      await api.recordDebtPayment(id, input);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to record payment");
    } finally {
      setSavingPaymentId(undefined);
    }
  }

  const debts = overview?.items.filter((i) => i.type === "debt") ?? [];
  const bankEmiDebts =
    overview?.items.filter(
      (i) => i.type === "debt" && i.debtCategory !== "personal"
    ) ?? [];
  const personalDebts =
    overview?.items.filter(
      (i) => i.type === "debt" && i.debtCategory === "personal"
    ) ?? [];
  const monthlyExpenses =
    overview?.items.filter((i) => i.type === "monthly_expense") ?? [];
  const creditCards =
    overview?.items.filter((i) => i.type === "credit_card") ?? [];
  const insurance =
    overview?.items.filter(
      (i) => i.type === "investment" && i.investmentCategory === "insurance"
    ) ?? [];
  const sipInvestments =
    overview?.items.filter(
      (i) => i.type === "investment" && i.investmentCategory === "sip"
    ) ?? [];
  const otherInvestments =
    overview?.items.filter(
      (i) =>
        i.type === "investment" &&
        (i.investmentCategory ?? "other") === "other"
    ) ?? [];
  const cur = overview?.profile.currency ?? "INR";
  const isEditing = Boolean(editingItemId);

  const visibleItems =
    tab === "monthly"
      ? monthlyExpenses
      : tab === "debts"
      ? debtSubTab === "bank_emi"
        ? bankEmiDebts
        : personalDebts
      : investmentSubTab === "insurance"
        ? insurance
        : investmentSubTab === "sip"
          ? sipInvestments
          : otherInvestments;

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={styles.title}>Finances</Text>
        <Text style={styles.subtitle}>
          Salary, debts, insurance, investments, and AI suggestions
        </Text>

        <Pressable
          style={[styles.analyzeBtn, analyzing && styles.disabled]}
          onPress={runAnalysis}
          disabled={analyzing || loading}
        >
          {analyzing ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Text style={styles.analyzeBtnText}>Analyze & Suggest</Text>
          )}
        </Pressable>

        <View style={styles.tabs}>
          {(
            [
              ["overview", "Overview"],
              ["salary", "Salary"],
              ["debts", "Debts"],
              ["cards", "Cards"],
              ["monthly", "Monthly"],
              ["investments", "Invest"],
              ["goals", "Goals"],
              ["reports", "Reports"],
            ] as const
          ).map(([key, label]) => (
            <Pressable
              key={key}
              style={[styles.tab, tab === key && styles.tabActive]}
              onPress={() => setTab(key)}
            >
              <Text style={[styles.tabText, tab === key && styles.tabTextActive]}>
                {label}
              </Text>
            </Pressable>
          ))}
        </View>

        {error && <Text style={styles.error}>{error}</Text>}

        {loading ? (
          <ActivityIndicator color={colors.accent} />
        ) : (
          <>
            {tab === "overview" && overview && (
              <>
                <View style={styles.cards}>
                <StatCard
                  label="Salary / mo"
                  value={formatMoney(cur, overview.summary.monthlySalary)}
                />
                <StatCard
                  label="Must-pay / mo"
                  value={formatMoney(cur, overview.summary.totalMonthlyExpenses)}
                />
                <StatCard
                  label="Outflow / mo"
                  value={formatMoney(cur, overview.summary.totalMonthlyOutflow)}
                />
                <StatCard
                  label="Bank EMIs"
                  value={formatMoney(cur, overview.summary.totalBankEmiDebt)}
                />
                <StatCard
                  label="Personal loans"
                  value={formatMoney(cur, overview.summary.totalPersonalDebt)}
                />
                <StatCard
                  label="Credit cards"
                  value={formatMoney(cur, overview.summary.totalCreditCardDebt)}
                />
                <StatCard
                  label="Card min due"
                  value={formatMoney(
                    cur,
                    overview.summary.totalMonthlyCreditCardPayments
                  )}
                />
                <StatCard
                  label="Insurance"
                  value={formatMoney(cur, overview.summary.totalInsurance)}
                />
                <StatCard
                  label="SIPs & stocks"
                  value={formatMoney(cur, overview.summary.totalSipInvestments)}
                />
                <StatCard
                  label="Monthly SIP"
                  value={formatMoney(
                    cur,
                    overview.summary.totalMonthlySipInvestments
                  )}
                />
                <StatCard
                  label="Other invest."
                  value={formatMoney(cur, overview.summary.totalOtherInvestments)}
                />
                <StatCard
                  label="Net worth"
                  value={formatMoney(cur, overview.summary.netWorth)}
                />
              </View>
              </>
            )}

            {tab === "salary" && (
              <View style={styles.form}>
                <TextInput
                  style={styles.input}
                  value={salary}
                  onChangeText={setSalary}
                  keyboardType="numeric"
                  placeholder="Monthly salary"
                  placeholderTextColor={colors.muted}
                />
                <TextInput
                  style={styles.input}
                  value={currency}
                  onChangeText={(v) => setCurrency(v.toUpperCase())}
                  placeholder="Currency (INR)"
                  placeholderTextColor={colors.muted}
                />
                <TextInput
                  style={[styles.input, styles.textArea]}
                  value={salaryNotes}
                  onChangeText={setSalaryNotes}
                  placeholder="Notes"
                  placeholderTextColor={colors.muted}
                  multiline
                />
                <Pressable
                  style={[styles.primaryBtn, saving && styles.disabled]}
                  onPress={saveSalary}
                  disabled={saving}
                >
                  <Text style={styles.primaryBtnText}>Save salary</Text>
                </Pressable>
              </View>
            )}

            {tab === "cards" && (
              <View style={styles.form}>
                <Text style={styles.monthlyHint}>
                  Track credit card balances, limits, minimum due, and record
                  payments.
                </Text>
                {isEditing && (
                  <Text style={styles.editingNotice}>
                    Editing {itemForm.name}
                  </Text>
                )}
                <TextInput
                  style={styles.input}
                  value={itemForm.name}
                  onChangeText={(name) => setItemForm({ ...itemForm, name })}
                  placeholder="e.g. HDFC Regalia, Amex"
                  placeholderTextColor={colors.muted}
                />
                <TextInput
                  style={styles.input}
                  value={itemForm.amount ? String(itemForm.amount) : ""}
                  onChangeText={(v) =>
                    setItemForm({ ...itemForm, amount: Number(v) || 0 })
                  }
                  keyboardType="numeric"
                  placeholder="Outstanding balance"
                  placeholderTextColor={colors.muted}
                />
                <TextInput
                  style={styles.input}
                  value={
                    itemForm.creditLimit != null
                      ? String(itemForm.creditLimit)
                      : ""
                  }
                  onChangeText={(v) =>
                    setItemForm({
                      ...itemForm,
                      creditLimit: Number(v) || undefined,
                    })
                  }
                  keyboardType="numeric"
                  placeholder="Credit limit"
                  placeholderTextColor={colors.muted}
                />
                <TextInput
                  style={styles.input}
                  value={
                    itemForm.monthlyPayment != null
                      ? String(itemForm.monthlyPayment)
                      : ""
                  }
                  onChangeText={(v) =>
                    setItemForm({
                      ...itemForm,
                      monthlyPayment: Number(v) || undefined,
                    })
                  }
                  keyboardType="numeric"
                  placeholder="Minimum due / monthly payment"
                  placeholderTextColor={colors.muted}
                />
                <TextInput
                  style={styles.input}
                  value={interestRateInput}
                  onChangeText={setInterestRateInput}
                  keyboardType="decimal-pad"
                  placeholder="Interest rate % APR (optional)"
                  placeholderTextColor={colors.muted}
                />
                <TextInput
                  style={styles.input}
                  value={itemForm.notes ?? ""}
                  onChangeText={(notes) => setItemForm({ ...itemForm, notes })}
                  placeholder="Billing cycle, due date..."
                  placeholderTextColor={colors.muted}
                />
                <FormActions
                  saving={saving}
                  disabled={!itemForm.name.trim()}
                  submitLabel={isEditing ? "Save changes" : "Add credit card"}
                  isEditing={isEditing}
                  onCancel={cancelEdit}
                  onSubmit={saveItem}
                />
                {overview && (
                  <View style={styles.monthlyTotal}>
                    <Text style={styles.monthlyTotalLabel}>
                      Total credit card debt
                    </Text>
                    <Text style={styles.monthlyTotalValue}>
                      {formatMoney(cur, overview.summary.totalCreditCardDebt)}
                    </Text>
                    <Text style={styles.monthlyTotalLabel}>
                      Minimum due this month
                    </Text>
                    <Text style={styles.monthlyTotalValue}>
                      {formatMoney(
                        cur,
                        overview.summary.totalMonthlyCreditCardPayments
                      )}
                    </Text>
                  </View>
                )}
                {creditCards.map((item) => (
                  <ItemRow
                    key={item.id}
                    item={item}
                    currency={cur}
                    showPayments
                    savingPayment={savingPaymentId === item.id}
                    isEditing={editingItemId === item.id}
                    onRecordPayment={recordPayment}
                    onEdit={() => startEditItem(item)}
                    onDelete={() => deleteItem(item.id)}
                  />
                ))}
              </View>
            )}

            {tab === "monthly" && (
              <View style={styles.form}>
                <Text style={styles.monthlyHint}>
                  Fixed monthly payments: rent, maintenance, WiFi, electricity,
                  and other bills.
                </Text>
                {isEditing && (
                  <Text style={styles.editingNotice}>
                    Editing {itemForm.name}
                  </Text>
                )}
                <TextInput
                  style={styles.input}
                  value={itemForm.name}
                  onChangeText={(name) => setItemForm({ ...itemForm, name })}
                  placeholder="e.g. Home rent, WiFi, Electricity"
                  placeholderTextColor={colors.muted}
                />
                <TextInput
                  style={styles.input}
                  value={itemForm.amount ? String(itemForm.amount) : ""}
                  onChangeText={(v) =>
                    setItemForm({ ...itemForm, amount: Number(v) || 0 })
                  }
                  keyboardType="numeric"
                  placeholder="Monthly amount"
                  placeholderTextColor={colors.muted}
                />
                <TextInput
                  style={styles.input}
                  value={itemForm.notes ?? ""}
                  onChangeText={(notes) => setItemForm({ ...itemForm, notes })}
                  placeholder="Notes (optional)"
                  placeholderTextColor={colors.muted}
                />
                <FormActions
                  saving={saving}
                  disabled={!itemForm.name.trim()}
                  submitLabel={
                    isEditing ? "Save changes" : "Add monthly payment"
                  }
                  isEditing={isEditing}
                  onCancel={cancelEdit}
                  onSubmit={saveItem}
                />
                {overview && (
                  <View style={styles.monthlyTotal}>
                    <Text style={styles.monthlyTotalLabel}>
                      Total monthly must-pay
                    </Text>
                    <Text style={styles.monthlyTotalValue}>
                      {formatMoney(cur, overview.summary.totalMonthlyExpenses)}
                    </Text>
                  </View>
                )}
                {monthlyExpenses.map((item) => (
                  <ItemRow
                    key={item.id}
                    item={item}
                    currency={cur}
                    isEditing={editingItemId === item.id}
                    onEdit={() => startEditItem(item)}
                    onDelete={() => deleteItem(item.id)}
                  />
                ))}
              </View>
            )}

            {tab === "debts" && (
              <View style={styles.subTabs}>
                {(
                  [
                    ["bank_emi", "Bank EMIs"],
                    ["personal", "Personal loans"],
                  ] as const
                ).map(([key, label]) => (
                  <Pressable
                    key={key}
                    style={[
                      styles.subTab,
                      debtSubTab === key && styles.subTabDebtActive,
                    ]}
                    onPress={() => setDebtSubTab(key)}
                  >
                    <Text
                      style={[
                        styles.subTabText,
                        debtSubTab === key && styles.subTabTextActive,
                      ]}
                    >
                      {label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}

            {tab === "investments" && (
              <View style={styles.subTabs}>
                {(
                  [
                    ["insurance", "Insurance"],
                    ["sip", "SIPs & Stocks"],
                    ["other", "Other"],
                  ] as const
                ).map(([key, label]) => (
                  <Pressable
                    key={key}
                    style={[
                      styles.subTab,
                      investmentSubTab === key && styles.subTabActive,
                    ]}
                    onPress={() => setInvestmentSubTab(key)}
                  >
                    <Text
                      style={[
                        styles.subTabText,
                        investmentSubTab === key && styles.subTabTextActive,
                      ]}
                    >
                      {label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}

            {(tab === "debts" || tab === "investments") && (
              <View style={styles.form}>
                {isEditing && (
                  <Text style={styles.editingNotice}>
                    Editing {itemForm.name}
                  </Text>
                )}
                <TextInput
                  style={styles.input}
                  value={itemForm.name}
                  onChangeText={(name) => setItemForm({ ...itemForm, name })}
                  placeholder={
                    tab === "debts"
                      ? debtSubTab === "bank_emi"
                        ? "e.g. Car loan, Gold loan, Home loan"
                        : "e.g. Loan from friend, family"
                      : investmentSubTab === "insurance"
                        ? "Insurance name"
                        : investmentSubTab === "sip"
                          ? "e.g. Nifty 50 SIP, Stock SIP"
                          : "Investment name"
                  }
                  placeholderTextColor={colors.muted}
                />
                <TextInput
                  style={styles.input}
                  value={itemForm.amount ? String(itemForm.amount) : ""}
                  onChangeText={(v) =>
                    setItemForm({ ...itemForm, amount: Number(v) || 0 })
                  }
                  keyboardType="numeric"
                  placeholder={
                    tab === "debts"
                      ? "Outstanding balance"
                      : investmentSubTab === "insurance"
                        ? "Sum assured / value"
                        : investmentSubTab === "sip"
                          ? "Current portfolio value"
                          : "Amount"
                  }
                  placeholderTextColor={colors.muted}
                />
                {tab === "debts" && debtSubTab === "bank_emi" && (
                  <TextInput
                    style={styles.input}
                    value={interestRateInput}
                    onChangeText={setInterestRateInput}
                    keyboardType="decimal-pad"
                    placeholder="Interest rate % APR (optional)"
                    placeholderTextColor={colors.muted}
                  />
                )}
                {tab === "debts" && (
                  <TextInput
                    style={styles.input}
                    value={
                      itemForm.monthlyPayment != null
                        ? String(itemForm.monthlyPayment)
                        : ""
                    }
                    onChangeText={(v) =>
                      setItemForm({
                        ...itemForm,
                        monthlyPayment: Number(v) || undefined,
                      })
                    }
                    keyboardType="numeric"
                    placeholder={
                      debtSubTab === "bank_emi"
                        ? "Monthly EMI (optional)"
                        : "Monthly repayment (optional)"
                    }
                    placeholderTextColor={colors.muted}
                  />
                )}
                {tab === "debts" && debtSubTab === "bank_emi" && (
                  <>
                    <TextInput
                      style={styles.input}
                      value={itemForm.startDate ?? ""}
                      onChangeText={(startDate) =>
                        setItemForm({
                          ...itemForm,
                          startDate: startDate || undefined,
                        })
                      }
                      placeholder="Start date (YYYY-MM-DD)"
                      placeholderTextColor={colors.muted}
                    />
                    <TextInput
                      style={styles.input}
                      value={itemForm.endDate ?? ""}
                      onChangeText={(endDate) =>
                        setItemForm({
                          ...itemForm,
                          endDate: endDate || undefined,
                        })
                      }
                      placeholder="End date (YYYY-MM-DD)"
                      placeholderTextColor={colors.muted}
                    />
                  </>
                )}
                {tab === "investments" &&
                  (investmentSubTab === "insurance" ||
                    investmentSubTab === "sip") && (
                  <TextInput
                    style={styles.input}
                    value={
                      itemForm.monthlyPayment != null
                        ? String(itemForm.monthlyPayment)
                        : ""
                    }
                    onChangeText={(v) =>
                      setItemForm({
                        ...itemForm,
                        monthlyPayment: Number(v) || undefined,
                      })
                    }
                    keyboardType="numeric"
                    placeholder={
                      investmentSubTab === "sip"
                        ? "Monthly investment (SIP)"
                        : "Monthly premium (optional)"
                    }
                    placeholderTextColor={colors.muted}
                  />
                )}
                <FormActions
                  saving={saving}
                  disabled={!itemForm.name.trim()}
                  submitLabel={
                    isEditing
                      ? "Save changes"
                      : `Add ${
                          tab === "debts"
                            ? debtSubTab === "bank_emi"
                              ? "bank EMI"
                              : "personal loan"
                            : investmentSubTab === "insurance"
                              ? "insurance"
                              : investmentSubTab === "sip"
                                ? "SIP / stock"
                                : "investment"
                        }`
                  }
                  isEditing={isEditing}
                  onCancel={cancelEdit}
                  onSubmit={saveItem}
                />

                {visibleItems.map((item) => (
                  <ItemRow
                    key={item.id}
                    item={item}
                    currency={cur}
                    showPayments={tab === "debts"}
                    savingPayment={savingPaymentId === item.id}
                    isEditing={editingItemId === item.id}
                    onRecordPayment={recordPayment}
                    onEdit={() => startEditItem(item)}
                    onDelete={() => deleteItem(item.id)}
                  />
                ))}
              </View>
            )}

            {tab === "goals" && (
              <FinanceGoalsPanel
                currency={cur}
                sourceReportId={selectedReportId}
                refreshKey={goalsRefreshKey}
              />
            )}

            {tab === "reports" && (
              <View style={styles.reportsSection}>
                <Text style={styles.sectionTitle}>Saved reports</Text>
                {reportsLoading ? (
                  <ActivityIndicator color={colors.accent} />
                ) : reports.length === 0 ? (
                  <Text style={styles.emptyReports}>
                    No reports yet. Tap Analyze & Suggest to generate your first
                    financial plan.
                  </Text>
                ) : (
                  reports.map((report) => (
                    <ReportRow
                      key={report.id}
                      report={report}
                      selected={
                        selectedReport?.rootReportId ===
                          (report.rootReportId ?? report.id) ||
                        selectedReportId === report.id ||
                        selectedReportId === report.latestVersionId
                      }
                      onOpen={() => openReport(report.latestVersionId ?? report.id)}
                      onDelete={() => deleteReport(report.id)}
                    />
                  ))
                )}

                {selectedReportId && (
                  <View style={styles.reportDetail}>
                    <Text style={styles.sectionTitle}>Report & chat</Text>
                    {!selectedReport ? (
                      <ActivityIndicator color={colors.accent} />
                    ) : (
                      <FinanceAdvicePanel
                        key={selectedReport.rootReportId ?? selectedReport.id}
                        embedded
                        integratedReportChat
                        reportId={
                          selectedReport.rootReportId ?? selectedReport.id
                        }
                        currency={cur}
                        defaultOpen
                        onGoalsChanged={() => setGoalsRefreshKey((k) => k + 1)}
                        onVersionsChanged={loadReports}
                      />
                    )}
                  </View>
                )}
              </View>
            )}
          </>
        )}
      </ScrollView>

      {tab !== "reports" && (
        <FinanceAdvicePanel
          currency={cur}
          defaultOpen={coachOpen}
          onGoalsChanged={() => setGoalsRefreshKey((k) => k + 1)}
          onDataChanged={load}
        />
      )}
    </View>
  );
}

function FormActions({
  saving,
  disabled,
  submitLabel,
  isEditing,
  onCancel,
  onSubmit,
}: {
  saving: boolean;
  disabled: boolean;
  submitLabel: string;
  isEditing: boolean;
  onCancel: () => void;
  onSubmit: () => void;
}) {
  return (
    <View style={styles.formActions}>
      <Pressable
        style={[styles.primaryBtn, (saving || disabled) && styles.disabled]}
        onPress={onSubmit}
        disabled={saving || disabled}
      >
        <Text style={styles.primaryBtnText}>
          {saving ? "Saving..." : submitLabel}
        </Text>
      </Pressable>
      {isEditing && (
        <Pressable style={styles.cancelBtn} onPress={onCancel}>
          <Text style={styles.cancelBtnText}>Cancel</Text>
        </Pressable>
      )}
    </View>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.card}>
      <Text style={styles.cardLabel}>{label}</Text>
      <Text style={styles.cardValue}>{value}</Text>
    </View>
  );
}

function ReportRow({
  report,
  selected,
  onOpen,
  onDelete,
}: {
  report: FinanceAnalysisReportSummary;
  selected: boolean;
  onOpen: () => void;
  onDelete: () => void;
}) {
  return (
    <Pressable
      style={[styles.reportRow, selected && styles.reportRowSelected]}
      onPress={onOpen}
    >
      <View style={{ flex: 1 }}>
        <Text style={styles.reportTitle}>{formatReportDate(report.createdAt)}</Text>
        {report.healthScore != null && (
          <Text style={styles.reportScore}>
            Health score: {report.healthScore}/100
            {(report.versionCount ?? 1) > 1
              ? ` · v${report.version} of ${report.versionCount}`
              : ""}
          </Text>
        )}
        {(report.versionCount ?? 1) > 1 && report.healthScore == null && (
          <Text style={styles.reportScore}>
            v{report.version} of {report.versionCount} versions
          </Text>
        )}
        <Text style={styles.reportPreview} numberOfLines={2}>
          {report.summary ?? report.messagePreview}
        </Text>
        {(report.chatMessageCount ?? 0) > 0 && (
          <Text style={styles.reportChatCount}>
            {report.chatMessageCount} chat message
            {report.chatMessageCount === 1 ? "" : "s"}
          </Text>
        )}
      </View>
      <Pressable onPress={onDelete}>
        <Text style={styles.deleteText}>Delete</Text>
      </Pressable>
    </Pressable>
  );
}

function ItemRow({
  item,
  currency,
  showPayments = false,
  savingPayment = false,
  isEditing = false,
  onRecordPayment,
  onEdit,
  onDelete,
}: {
  item: FinanceItem;
  currency: string;
  showPayments?: boolean;
  savingPayment?: boolean;
  isEditing?: boolean;
  onRecordPayment?: (id: string, input: RecordDebtPaymentInput) => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentNote, setPaymentNote] = useState("");
  const [paymentDate, setPaymentDate] = useState("");
  const isDebt = item.type === "debt";
  const isCreditCard = item.type === "credit_card";
  const isPayable = isDebt || isCreditCard;
  const isMonthlyExpense = item.type === "monthly_expense";
  const canRecordPayment =
    isPayable &&
    item.paymentStatus !== "fully_paid" &&
    item.amount > 0 &&
    onRecordPayment;

  return (
    <View
      style={[
        styles.itemRow,
        isEditing && styles.itemRowEditing,
      ]}
    >
      <View style={{ flex: 1, gap: spacing.sm }}>
        <Pressable
          onPress={
            showPayments && isPayable ? () => setExpanded((v) => !v) : undefined
          }
          style={[
            styles.itemCardHeader,
            showPayments && isPayable && expanded && styles.itemCardHeaderExpanded,
          ]}
        >
          <View style={styles.itemHeader}>
            <Text style={styles.itemName}>{item.name}</Text>
            {isPayable && (
              <Text style={styles.paymentBadge}>
                {paymentStatusLabel(item.paymentStatus)}
              </Text>
            )}
            {showPayments && isPayable && (
              <Text style={styles.paymentsToggle}>
                {expanded ? "▾ Payments" : "▸ Payments"}
              </Text>
            )}
          </View>
          <Text style={styles.itemDetail}>
            {isPayable ? (
              <>
                Outstanding {formatMoney(currency, item.amount)}
                {item.initialAmount != null &&
                  item.initialAmount !== item.amount &&
                  ` · Paid ${formatMoney(currency, item.amountPaid ?? 0)} of ${formatMoney(currency, item.initialAmount)}`}
              </>
            ) : isMonthlyExpense ? (
              `${formatMoney(currency, item.amount)}/month`
            ) : (
              formatMoney(currency, item.amount)
            )}
            {isCreditCard && item.creditLimit != null &&
              ` · Limit ${formatMoney(currency, item.creditLimit)}`}
            {isCreditCard &&
              item.creditLimit != null &&
              item.creditLimit > 0 &&
              ` · ${((item.amount / item.creditLimit) * 100).toFixed(0)}% used`}
            {(isDebt || isCreditCard) && item.interestRate != null &&
              ` · ${item.interestRate}% APR`}
            {isDebt && item.monthlyPayment != null &&
              (item.debtCategory === "personal"
                ? ` · Repay ${formatMoney(currency, item.monthlyPayment)}/mo`
                : ` · EMI ${formatMoney(currency, item.monthlyPayment)}`)}
            {isCreditCard && item.monthlyPayment != null &&
              ` · Min due ${formatMoney(currency, item.monthlyPayment)}/mo`}
            {item.type === "debt" &&
              item.debtCategory === "bank_emi" &&
              (item.startDate || item.endDate) &&
              ` · ${item.startDate ?? "?"} → ${item.endDate ?? "?"}`}
            {item.type === "debt" && item.debtCategory === "personal" &&
              " · Personal loan"}
            {item.investmentCategory === "insurance" ? " · Insurance" : ""}
            {item.investmentCategory === "sip" ? " · SIP / stock" : ""}
            {item.monthlyPayment != null && item.investmentCategory === "insurance"
              ? ` · Premium ${formatMoney(currency, item.monthlyPayment)}/mo`
              : ""}
            {item.monthlyPayment != null && item.investmentCategory === "sip"
              ? ` · SIP ${formatMoney(currency, item.monthlyPayment)}/mo`
              : ""}
          </Text>
        </Pressable>

        {showPayments && isPayable && expanded && (
          <View style={styles.paymentSection}>
                {canRecordPayment && (
                  <View style={{ gap: spacing.sm }}>
                    <Text style={styles.paymentSectionTitle}>Record payment</Text>
                    <TextInput
                      style={styles.input}
                      value={paymentAmount}
                      onChangeText={setPaymentAmount}
                      keyboardType="numeric"
                      placeholder={`Partial amount (max ${item.amount})`}
                      placeholderTextColor={colors.muted}
                    />
                    <TextInput
                      style={styles.input}
                      value={paymentDate}
                      onChangeText={setPaymentDate}
                      placeholder="Payment date (YYYY-MM-DD)"
                      placeholderTextColor={colors.muted}
                    />
                    <TextInput
                      style={styles.input}
                      value={paymentNote}
                      onChangeText={setPaymentNote}
                      placeholder="Note (optional)"
                      placeholderTextColor={colors.muted}
                    />
                    <View style={styles.paymentActions}>
                      <Pressable
                        style={[
                          styles.partialBtn,
                          (savingPayment || !paymentAmount.trim()) && styles.disabled,
                        ]}
                        disabled={savingPayment || !paymentAmount.trim()}
                        onPress={() => {
                          onRecordPayment?.(item.id, {
                            kind: "partial",
                            amount: Number(paymentAmount) || 0,
                            note: paymentNote.trim() || undefined,
                            paidAt: paymentDate || undefined,
                          });
                          setPaymentAmount("");
                          setPaymentNote("");
                          setPaymentDate("");
                        }}
                      >
                        <Text style={styles.partialBtnText}>
                          {savingPayment ? "Saving..." : "Partial payment"}
                        </Text>
                      </Pressable>
                      <Pressable
                        style={[styles.fullBtn, savingPayment && styles.disabled]}
                        disabled={savingPayment}
                        onPress={() => {
                          onRecordPayment?.(item.id, {
                            kind: "full",
                            note: paymentNote.trim() || undefined,
                            paidAt: paymentDate || undefined,
                          });
                          setPaymentAmount("");
                          setPaymentNote("");
                          setPaymentDate("");
                        }}
                      >
                        <Text style={styles.fullBtnText}>
                          {savingPayment ? "Saving..." : "Fully paid"}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                )}

                <View style={{ gap: spacing.sm }}>
                  <Text style={styles.paymentSectionTitle}>Payment history</Text>
                  {item.payments?.length ? (
                    item.payments.map((payment) => (
                      <View key={payment.id} style={styles.paymentHistoryRow}>
                        <Text style={styles.paymentHistoryAmount}>
                          {formatMoney(currency, payment.amount)}
                        </Text>
                        <Text style={styles.paymentHistoryMeta}>
                          {payment.kind === "full"
                            ? "Fully paid"
                            : "Partial payment"}{" "}
                          · {formatReportDate(payment.paidAt)}
                        </Text>
                        {payment.note ? (
                          <Text style={styles.paymentHistoryNote}>{payment.note}</Text>
                        ) : null}
                      </View>
                    ))
                  ) : (
                    <Text style={styles.paymentHistoryEmpty}>
                      No payments recorded yet.
                    </Text>
                  )}
                </View>
              </View>
            )}
      </View>
      <View style={styles.itemActions}>
        <Pressable onPress={onEdit}>
          <Text style={styles.editText}>Edit</Text>
        </Pressable>
        <Pressable onPress={onDelete}>
          <Text style={styles.deleteText}>Remove</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scrollContent: {
    padding: spacing.md,
    paddingBottom: 280,
    gap: spacing.md,
  },
  title: { color: colors.foreground, fontSize: 24, fontWeight: "700" },
  subtitle: { color: colors.muted, fontSize: 13 },
  analyzeBtn: {
    backgroundColor: "#059669",
    borderRadius: 10,
    paddingVertical: spacing.sm,
    alignItems: "center",
    minHeight: 44,
    justifyContent: "center",
  },
  analyzeBtnText: { color: "#fff", fontWeight: "700", fontSize: 15 },
  sectionTitle: { color: colors.foreground, fontWeight: "600", fontSize: 15 },
  monthlyHint: { color: colors.muted, fontSize: 13, lineHeight: 18 },
  monthlyTotal: {
    borderWidth: 1,
    borderColor: "rgba(139,92,246,0.3)",
    borderRadius: 10,
    padding: spacing.sm,
    backgroundColor: "rgba(139,92,246,0.08)",
    gap: 4,
  },
  monthlyTotalLabel: { color: colors.muted, fontSize: 12 },
  monthlyTotalValue: { color: "#c4b5fd", fontWeight: "700", fontSize: 18 },
  reportsSection: { gap: spacing.sm },
  emptyReports: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 18,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: spacing.md,
    backgroundColor: colors.surface,
    textAlign: "center",
  },
  reportRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: spacing.sm,
    backgroundColor: colors.surface,
  },
  reportRowSelected: {
    borderColor: "rgba(16,185,129,0.5)",
    backgroundColor: "rgba(16,185,129,0.08)",
  },
  reportTitle: { color: colors.foreground, fontWeight: "600", fontSize: 13 },
  reportScore: { color: "#6ee7b7", fontSize: 11, marginTop: 2 },
  reportPreview: { color: colors.muted, fontSize: 12, marginTop: 4, lineHeight: 17 },
  reportChatCount: { color: "#6ee7b7", fontSize: 11, marginTop: 4, opacity: 0.85 },
  reportDetail: {
    marginTop: spacing.sm,
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: spacing.sm,
    backgroundColor: colors.surface,
  },
  reportDate: { color: colors.muted, fontSize: 11 },
  reportHint: { color: colors.muted, fontSize: 12, lineHeight: 18 },
  versionRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  versionPill: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  versionPillActive: {
    borderColor: "rgba(16,185,129,0.5)",
    backgroundColor: "rgba(16,185,129,0.12)",
  },
  versionPillText: { color: colors.muted, fontSize: 11 },
  versionPillTextActive: { color: "#6ee7b7" },
  revisionNote: {
    color: "#bae6fd",
    fontSize: 12,
    lineHeight: 18,
    borderWidth: 1,
    borderColor: "rgba(56,189,248,0.25)",
    backgroundColor: "rgba(56,189,248,0.08)",
    borderRadius: 8,
    padding: spacing.sm,
  },
  revisionCard: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: spacing.sm,
    gap: spacing.sm,
    backgroundColor: colors.surface,
  },
  revisionTitle: { color: colors.foreground, fontWeight: "600", fontSize: 14 },
  revisionHint: { color: colors.muted, fontSize: 12, lineHeight: 18 },
  revisionBtn: {
    alignSelf: "flex-start",
    backgroundColor: "#059669",
    borderRadius: 8,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: 40,
    justifyContent: "center",
  },
  revisionBtnText: { color: "#fff", fontWeight: "600", fontSize: 12 },
  tabs: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  tab: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
  },
  tabActive: { backgroundColor: "#059669", borderColor: "#059669" },
  tabText: { color: colors.muted, fontSize: 12 },
  tabTextActive: { color: "#fff", fontWeight: "600" },
  subTabs: { flexDirection: "row", gap: spacing.sm },
  subTab: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingVertical: spacing.sm,
    alignItems: "center",
    backgroundColor: colors.surface,
  },
  subTabActive: { backgroundColor: "rgba(5,150,105,0.25)", borderColor: "#059669" },
  subTabDebtActive: { backgroundColor: "rgba(220,38,38,0.25)", borderColor: "#dc2626" },
  subTabText: { color: colors.muted, fontSize: 12, fontWeight: "600" },
  subTabTextActive: { color: colors.foreground },
  error: { color: "#fca5a5", fontSize: 13 },
  cards: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  card: {
    width: "48%",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: spacing.sm,
    backgroundColor: colors.surface,
  },
  cardLabel: { color: colors.muted, fontSize: 11 },
  cardValue: { color: colors.foreground, fontWeight: "600", marginTop: 4 },
  form: { gap: spacing.sm },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    color: colors.foreground,
    backgroundColor: colors.surface,
  },
  textArea: { minHeight: 72, textAlignVertical: "top" },
  primaryBtn: {
    backgroundColor: "#059669",
    borderRadius: 8,
    paddingVertical: spacing.sm,
    alignItems: "center",
  },
  primaryBtnText: { color: "#fff", fontWeight: "600" },
  formActions: { gap: spacing.sm },
  cancelBtn: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingVertical: spacing.sm,
    alignItems: "center",
  },
  cancelBtnText: { color: colors.muted, fontWeight: "600" },
  editingNotice: {
    color: "#6ee7b7",
    backgroundColor: "rgba(16,185,129,0.08)",
    borderWidth: 1,
    borderColor: "rgba(16,185,129,0.25)",
    borderRadius: 8,
    padding: spacing.sm,
  },
  itemRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: spacing.sm,
    backgroundColor: colors.surface,
  },
  itemRowEditing: {
    borderColor: "rgba(16,185,129,0.45)",
  },
  itemActions: {
    gap: spacing.sm,
    alignItems: "flex-end",
  },
  editText: { color: "#6ee7b7", fontSize: 12 },
  itemHeader: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: spacing.sm,
  },
  itemCardHeader: {
    gap: 4,
    borderRadius: 8,
    padding: 4,
    marginHorizontal: -4,
  },
  itemCardHeaderExpanded: {
    backgroundColor: "rgba(16,185,129,0.06)",
  },
  paymentBadge: {
    color: "#6ee7b7",
    fontSize: 11,
    fontWeight: "600",
  },
  paymentsToggle: { color: "#6ee7b7", fontSize: 12, fontWeight: "600" },
  paymentSection: {
    gap: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
  },
  paymentSectionTitle: {
    color: colors.foreground,
    fontSize: 13,
    fontWeight: "600",
  },
  paymentActions: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  partialBtn: {
    backgroundColor: "#d97706",
    borderRadius: 8,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
  },
  partialBtnText: { color: "#fff", fontWeight: "600", fontSize: 12 },
  fullBtn: {
    backgroundColor: "#059669",
    borderRadius: 8,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
  },
  fullBtnText: { color: "#fff", fontWeight: "600", fontSize: 12 },
  paymentHistoryRow: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: spacing.sm,
    backgroundColor: colors.background,
    gap: 2,
  },
  paymentHistoryAmount: { color: colors.foreground, fontWeight: "600" },
  paymentHistoryMeta: { color: colors.muted, fontSize: 11 },
  paymentHistoryNote: { color: colors.muted, fontSize: 11 },
  paymentHistoryEmpty: { color: colors.muted, fontSize: 12 },
  itemName: { color: colors.foreground, fontWeight: "600" },
  itemDetail: { color: colors.muted, fontSize: 12, marginTop: 2 },
  deleteText: { color: "#fca5a5", fontSize: 12 },
  disabled: { opacity: 0.5 },
});
