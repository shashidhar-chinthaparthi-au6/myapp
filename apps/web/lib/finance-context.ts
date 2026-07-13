import type {
  FinanceChatTurn,
  FinanceGoal,
  FinanceItem,
  FinanceProfile,
  FinanceSummary,
} from "@myapp/shared";
import {
  FinanceAnalysisReport as FinanceAnalysisReportModel,
  FinanceConversation as FinanceConversationModel,
  FinanceGoal as FinanceGoalModel,
  FinanceItem as FinanceItemModel,
  FinanceProfile as FinanceProfileModel,
} from "@myapp/db";
import { connectDB } from "@myapp/db";
import type { UserDocument } from "@myapp/db";
import {
  buildFinanceSummary,
  toFinanceGoalResponse,
  toFinanceItemResponse,
  toFinanceProfileResponse,
} from "./serializers";

export async function getOrCreateFinanceProfile(userId: UserDocument["_id"]) {
  await connectDB();
  let profile = await FinanceProfileModel.findOne({ userId });
  if (!profile) {
    profile = await FinanceProfileModel.create({ userId });
  }
  return profile;
}

export async function loadFinanceContext(userId: UserDocument["_id"]) {
  const profile = await getOrCreateFinanceProfile(userId);
  const items = await FinanceItemModel.find({ userId }).sort({ createdAt: -1 });
  const profileResponse = toFinanceProfileResponse(profile);
  const itemResponses = items.map(toFinanceItemResponse);
  const summary = buildFinanceSummary(profileResponse, itemResponses);
  return { profile: profileResponse, items: itemResponses, summary };
}

export async function loadFinanceGoals(userId: UserDocument["_id"]) {
  await connectDB();
  const goals = await FinanceGoalModel.find({ userId }).sort({ createdAt: -1 });
  return goals.map(toFinanceGoalResponse);
}

export async function loadFinanceReportContext(
  userId: UserDocument["_id"],
  reportId: string
) {
  await connectDB();
  const report = await FinanceAnalysisReportModel.findOne({
    _id: reportId,
    userId,
  });
  if (!report) return null;

  const r = report.report as Record<string, unknown>;
  const parts = [
    report.summary ? `Summary: ${report.summary}` : null,
    typeof r.message === "string" ? `Overview: ${r.message}` : null,
    report.healthScore != null ? `Health score: ${report.healthScore}/100` : null,
    Array.isArray(r.priorities) && r.priorities.length
      ? `Priorities: ${(r.priorities as string[]).join("; ")}`
      : null,
    Array.isArray(r.savingsPlan) && r.savingsPlan.length
      ? `Suggested savings: ${(r.savingsPlan as string[]).join("; ")}`
      : null,
    Array.isArray(r.gaps) && r.gaps.length
      ? `Gaps: ${(r.gaps as string[]).join("; ")}`
      : null,
    Array.isArray(r.actionItems) && r.actionItems.length
      ? `Action items: ${(r.actionItems as string[]).join("; ")}`
      : null,
  ].filter(Boolean);

  return parts.join("\n");
}

export async function resolveReportRootId(
  userId: UserDocument["_id"],
  reportId: string
): Promise<string | null> {
  await connectDB();
  const report = await FinanceAnalysisReportModel.findOne({
    _id: reportId,
    userId,
  });
  if (!report) return null;
  return report.rootReportId?.toString() ?? report._id.toString();
}

export async function loadFinanceConversationMessages(
  userId: UserDocument["_id"],
  reportId: string
): Promise<FinanceChatTurn[]> {
  await connectDB();
  const rootReportId = await resolveReportRootId(userId, reportId);
  if (!rootReportId) return [];

  const conversation = await FinanceConversationModel.findOne({
    userId,
    reportId: rootReportId,
  });
  if (!conversation?.messages?.length) return [];

  return conversation.messages.map(
    (message: {
      role: string;
      content: string;
      attachments?: unknown;
      monthlyPlan?: FinanceChatTurn["monthlyPlan"];
    }) => ({
      role: message.role as "user" | "assistant",
      content: message.content,
      attachments: message.attachments as FinanceChatTurn["attachments"],
      monthlyPlan: message.monthlyPlan,
    })
  );
}

export function formatMonthlyPlanForPrompt(
  plan: FinanceChatTurn["monthlyPlan"],
  currency = "INR"
) {
  if (!plan?.length) return "";
  return plan
    .map(
      (row) =>
        `- ${row.category}: ${currency} ${row.amount.toLocaleString()}` +
        (row.note ? ` (${row.note})` : "")
    )
    .join("\n");
}

export function getLatestChatMonthlyPlan(messages: FinanceChatTurn[]) {
  for (let i = messages.length - 1; i >= 0; i--) {
    const turn = messages[i];
    if (turn.role === "assistant" && turn.monthlyPlan?.length) {
      return turn.monthlyPlan;
    }
  }
  return undefined;
}

export function enrichMonthlyPlanWithPercentages(
  plan: NonNullable<FinanceChatTurn["monthlyPlan"]>,
  monthlySalary: number
) {
  if (!monthlySalary) return plan;
  return plan.map((row) => ({
    ...row,
    percentage: Math.round((row.amount / monthlySalary) * 100),
  }));
}

export function formatConversationForPrompt(
  messages: FinanceChatTurn[],
  currency = "INR"
) {
  if (!messages.length) return "No chat discussion yet.";
  return messages
    .map((message) => {
      let block = `${message.role.toUpperCase()}: ${message.content}`;
      if (message.monthlyPlan?.length) {
        block +=
          `\n[Monthly plan table from chat — copy these exact line items into the saved report]\n` +
          formatMonthlyPlanForPrompt(message.monthlyPlan, currency);
      }
      return block;
    })
    .join("\n\n");
}

export async function loadFinanceReportFullContext(
  userId: UserDocument["_id"],
  reportId: string
) {
  await connectDB();
  const report = await FinanceAnalysisReportModel.findOne({
    _id: reportId,
    userId,
  });
  if (!report) return null;

  const r = report.report as Record<string, unknown>;
  const sections = [
    report.version && report.version > 1
      ? `Report version: v${report.version}`
      : "Report version: v1 (original)",
    report.revisionNote ? `Revision note: ${report.revisionNote}` : null,
    report.summary ? `Summary: ${report.summary}` : null,
    typeof r.message === "string" ? `Overview: ${r.message}` : null,
    report.healthScore != null ? `Health score: ${report.healthScore}/100` : null,
    Array.isArray(r.missingItems) && r.missingItems.length
      ? `Missing items: ${(r.missingItems as string[]).join("; ")}`
      : null,
    Array.isArray(r.gaps) && r.gaps.length
      ? `Gaps: ${(r.gaps as string[]).join("; ")}`
      : null,
    Array.isArray(r.priorities) && r.priorities.length
      ? `Priorities: ${(r.priorities as string[]).join("; ")}`
      : null,
    Array.isArray(r.monthlyPlan) && r.monthlyPlan.length
      ? `Monthly plan: ${(r.monthlyPlan as { category: string; amount: number; note?: string }[])
          .map(
            (item) =>
              `${item.category} ${item.amount}${item.note ? ` (${item.note})` : ""}`
          )
          .join("; ")}`
      : null,
    Array.isArray(r.savingsPlan) && r.savingsPlan.length
      ? `Savings plan: ${(r.savingsPlan as string[]).join("; ")}`
      : null,
    Array.isArray(r.actionItems) && r.actionItems.length
      ? `Action items: ${(r.actionItems as string[]).join("; ")}`
      : null,
  ].filter(Boolean);

  return sections.join("\n");
}

export async function saveFinanceConversation(input: {
  userId: UserDocument["_id"];
  reportId: string;
  messages: FinanceChatTurn[];
}) {
  await connectDB();
  const rootReportId = await resolveReportRootId(input.userId, input.reportId);
  if (!rootReportId) return;

  const storedMessages = input.messages.map((message) => ({
    role: message.role,
    content: message.content,
    attachments: message.attachments,
    monthlyPlan: message.monthlyPlan,
    createdAt: new Date(),
  }));

  await FinanceConversationModel.findOneAndUpdate(
    { userId: input.userId, reportId: rootReportId },
    { messages: storedMessages },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
}

export function formatGoalsForPrompt(goals: FinanceGoal[]) {
  const active = goals.filter((goal) => goal.status === "active");
  if (!active.length) return "Active financial goals: none recorded yet.";

  return (
    "Active financial goals:\n" +
    active
      .map((goal) => {
        const progress =
          goal.targetAmount != null && goal.targetAmount > 0
            ? `${goal.currency} ${goal.currentAmount.toLocaleString()} / ${goal.currency} ${goal.targetAmount.toLocaleString()} (${Math.round((goal.currentAmount / goal.targetAmount) * 100)}%)`
            : `${goal.currency} ${goal.currentAmount.toLocaleString()} saved`;
        return (
          `- ${goal.title} [${goal.category}]` +
          (goal.deadline ? `, deadline ${goal.deadline}` : "") +
          `: ${progress}` +
          (goal.description ? ` — ${goal.description}` : "")
        );
      })
      .join("\n")
  );
}

export function formatFinanceContextForPrompt(input: {
  profile: FinanceProfile;
  items: FinanceItem[];
  summary: FinanceSummary;
  goals?: FinanceGoal[];
}) {
  const { profile, items, summary, goals = [] } = input;
  const debts = items.filter((i) => i.type === "debt");
  const creditCards = items.filter((i) => i.type === "credit_card");
  const bankEmiDebts = debts.filter((i) => i.debtCategory !== "personal");
  const personalDebts = debts.filter((i) => i.debtCategory === "personal");
  const investments = items.filter((i) => i.type === "investment");
  const monthlyExpenses = items.filter((i) => i.type === "monthly_expense");
  const insurance = investments.filter((i) => i.investmentCategory === "insurance");
  const sipInvestments = investments.filter((i) => i.investmentCategory === "sip");
  const otherInvestments = investments.filter(
    (i) => (i.investmentCategory ?? "other") === "other"
  );

  const formatInvestment = (i: FinanceItem) =>
    `- ${i.name}: ${profile.currency} ${i.amount.toLocaleString()}` +
    (i.expectedReturn != null ? ` @ ${i.expectedReturn}% expected` : "") +
    (i.monthlyPayment != null
      ? i.investmentCategory === "sip"
        ? `, SIP ${profile.currency} ${i.monthlyPayment.toLocaleString()}/mo`
        : `, premium ${profile.currency} ${i.monthlyPayment.toLocaleString()}/mo`
      : "") +
    (i.notes ? ` (${i.notes})` : "");

  const formatCreditCard = (c: FinanceItem) => {
    const statusLabel =
      c.paymentStatus === "fully_paid"
        ? "fully paid"
        : c.paymentStatus === "partially_paid"
          ? "partially paid"
          : "active";
    const utilization =
      c.creditLimit != null && c.creditLimit > 0
        ? `, ${((c.amount / c.creditLimit) * 100).toFixed(0)}% utilized`
        : "";
    const paymentHistory =
      c.payments?.length
        ? `; payments: ${c.payments
            .map(
              (p) =>
                `${profile.currency} ${p.amount.toLocaleString()} (${p.kind}${p.note ? `, ${p.note}` : ""})`
            )
            .join("; ")}`
        : "";

    return (
      `- ${c.name}: ${profile.currency} ${c.amount.toLocaleString()} outstanding` +
      (c.creditLimit != null
        ? ` of ${profile.currency} ${c.creditLimit.toLocaleString()} limit`
        : "") +
      ` [${statusLabel}]` +
      utilization +
      (c.interestRate != null ? ` @ ${c.interestRate}% APR` : "") +
      (c.monthlyPayment != null
        ? `, min due ${profile.currency} ${c.monthlyPayment.toLocaleString()}/mo`
        : "") +
      paymentHistory +
      (c.notes ? ` (${c.notes})` : "")
    );
  };

  const formatDebt = (d: FinanceItem, kind: "bank" | "personal") => {
    const statusLabel =
      d.paymentStatus === "fully_paid"
        ? "fully paid"
        : d.paymentStatus === "partially_paid"
          ? "partially paid"
          : "active";
    const paidInfo =
      d.amountPaid != null && d.amountPaid > 0
        ? `, paid ${profile.currency} ${d.amountPaid.toLocaleString()}`
        : "";
    const paymentHistory =
      d.payments?.length
        ? `; payments: ${d.payments
            .map(
              (p) =>
                `${profile.currency} ${p.amount.toLocaleString()} (${p.kind}${p.note ? `, ${p.note}` : ""})`
            )
            .join("; ")}`
        : "";

    return (
      `- ${d.name}: ${profile.currency} ${d.amount.toLocaleString()} outstanding` +
      (d.initialAmount != null && d.initialAmount !== d.amount
        ? ` of ${profile.currency} ${d.initialAmount.toLocaleString()} original`
        : "") +
      ` [${statusLabel}]` +
      paidInfo +
      (kind === "bank" && d.interestRate != null ? ` @ ${d.interestRate}% APR` : "") +
      (d.monthlyPayment != null
        ? kind === "bank"
          ? `, EMI ${profile.currency} ${d.monthlyPayment.toLocaleString()}`
          : `, repayment ${profile.currency} ${d.monthlyPayment.toLocaleString()}/mo`
        : "") +
      (kind === "bank" && d.startDate ? `, start ${d.startDate}` : "") +
      (kind === "bank" && d.endDate ? `, end ${d.endDate}` : "") +
      paymentHistory +
      (d.notes ? ` (${d.notes})` : "")
    );
  };

  const lines = [
    `Monthly salary: ${profile.currency} ${profile.monthlySalary.toLocaleString()}`,
    profile.salaryNotes ? `Salary notes: ${profile.salaryNotes}` : null,
    `Total debt: ${profile.currency} ${summary.totalDebt.toLocaleString()} (${summary.debtCount} items)`,
    `  Bank EMIs: ${profile.currency} ${summary.totalBankEmiDebt.toLocaleString()} (${summary.bankEmiCount} items)`,
    `  Personal loans: ${profile.currency} ${summary.totalPersonalDebt.toLocaleString()} (${summary.personalDebtCount} items)`,
    `  Credit cards: ${profile.currency} ${summary.totalCreditCardDebt.toLocaleString()} (${summary.creditCardCount} items, min due ${profile.currency} ${summary.totalMonthlyCreditCardPayments.toLocaleString()}/mo)`,
    `Total investments: ${profile.currency} ${summary.totalInvestments.toLocaleString()} (${summary.investmentCount} items)`,
    `  Insurance: ${profile.currency} ${summary.totalInsurance.toLocaleString()} (${summary.insuranceCount} items)`,
    `  SIPs & stocks: ${profile.currency} ${summary.totalSipInvestments.toLocaleString()} (${summary.sipCount} items, ${profile.currency} ${summary.totalMonthlySipInvestments.toLocaleString()}/mo invested)`,
    `  Other investments: ${profile.currency} ${summary.totalOtherInvestments.toLocaleString()} (${summary.otherInvestmentCount} items)`,
    `Net worth (investments - debt): ${profile.currency} ${summary.netWorth.toLocaleString()}`,
    `Monthly debt payments: ${profile.currency} ${summary.monthlyDebtPayments.toLocaleString()}`,
    `Credit card minimum due: ${profile.currency} ${summary.totalMonthlyCreditCardPayments.toLocaleString()}`,
    `Monthly must-pay (rent, bills, etc.): ${profile.currency} ${summary.totalMonthlyExpenses.toLocaleString()} (${summary.monthlyExpenseCount} items)`,
    `Total monthly outflow (EMIs + cards + must-pay): ${profile.currency} ${summary.totalMonthlyOutflow.toLocaleString()}`,
    `Debt payment to income ratio: ${(summary.debtToIncomeRatio * 100).toFixed(1)}%`,
    `Fixed monthly costs to income ratio: ${(summary.fixedCostToIncomeRatio * 100).toFixed(1)}%`,
    "",
    "Bank EMIs (car, gold, home loans, etc.):",
    bankEmiDebts.length
      ? bankEmiDebts.map((d) => formatDebt(d, "bank")).join("\n")
      : "- None recorded",
    "",
    "Personal loans (friends, family — typically no interest):",
    personalDebts.length
      ? personalDebts.map((d) => formatDebt(d, "personal")).join("\n")
      : "- None recorded",
    "",
    "Credit cards:",
    creditCards.length
      ? creditCards.map(formatCreditCard).join("\n")
      : "- None recorded",
    "",
    "Monthly must-pay (rent, maintenance, WiFi, electricity, etc.):",
    monthlyExpenses.length
      ? monthlyExpenses
          .map(
            (e) =>
              `- ${e.name}: ${profile.currency} ${e.amount.toLocaleString()}/mo` +
              (e.notes ? ` (${e.notes})` : "")
          )
          .join("\n")
      : "- None recorded",
    "",
    "Insurance:",
    insurance.length
      ? insurance.map(formatInvestment).join("\n")
      : "- None recorded",
    "",
    "SIPs & stocks (monthly investments):",
    sipInvestments.length
      ? sipInvestments.map(formatInvestment).join("\n")
      : "- None recorded",
    "",
    "Other investments:",
    otherInvestments.length
      ? otherInvestments.map(formatInvestment).join("\n")
      : "- None recorded",
    "",
    formatGoalsForPrompt(goals),
  ];

  return lines.filter(Boolean).join("\n");
}
