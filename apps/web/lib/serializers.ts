import type {
  AIPresetDocument,
  CommentDocument,
  FinanceAnalysisReportDocument,
  FinanceConversationDocument,
  FinanceGoalDocument,
  FinanceItemDocument,
  FinanceProfileDocument,
  HealthAnalysisReportDocument,
  HealthItemDocument,
  HealthProfileDocument,
  DietFoodDocument,
  DietMealLogDocument,
  DietConversationDocument,
  ExerciseItemDocument,
  ExerciseLogDocument,
  TodoDocument,
} from "@myapp/db";
import type {
  AgentConfig,
  Comment,
  DietConversation,
  DietFood,
  DietMealLog,
  ExerciseItem,
  ExerciseLog,
  ExerciseOverview,
  FinanceAdviceResponse,
  FinanceAnalysisReport,
  FinanceAnalysisReportSummary,
  FinanceChatTurn,
  FinanceConversation,
  FinanceGoal,
  FinanceItem,
  DebtPaymentRecord,
  FinanceOverview,
  FinanceProfile,
  FinanceSummary,
  HealthAdviceResponse,
  HealthAnalysisReport,
  HealthAnalysisReportSummary,
  HealthItem,
  HealthOverview,
  HealthProfile,
  HealthSummary,
  Todo,
  TodoDetail,
} from "@myapp/shared";

export function toPresetResponse(doc: AIPresetDocument): AgentConfig {
  return {
    id: doc._id.toString(),
    name: doc.name,
    provider: doc.provider,
    model: doc.model,
    temperature: doc.temperature,
    maxTokens: doc.maxTokens ?? undefined,
    reasoningEffort: doc.reasoningEffort ?? undefined,
    category: doc.category ?? "personal",
    systemPrompt: doc.systemPrompt ?? undefined,
    isDefault: doc.isDefault,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export function toTodoResponse(
  doc: TodoDocument,
  commentCount = 0
): Todo {
  return {
    id: doc._id.toString(),
    title: doc.title,
    description: doc.description ?? "",
    category: doc.category,
    status: doc.status,
    agentConfigId: doc.agentConfigId?.toString(),
    commentCount,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export function toCommentResponse(doc: CommentDocument): Comment {
  return {
    id: doc._id.toString(),
    todoId: doc.todoId.toString(),
    content: doc.content,
    authorName: doc.authorName,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export function toTodoDetailResponse(
  doc: TodoDocument,
  comments: CommentDocument[]
): TodoDetail {
  return {
    ...toTodoResponse(doc, comments.length),
    comments: comments.map(toCommentResponse),
  };
}

export function toFinanceProfileResponse(
  doc: FinanceProfileDocument
): FinanceProfile {
  return {
    id: doc._id.toString(),
    monthlySalary: doc.monthlySalary ?? 0,
    currency: doc.currency ?? "INR",
    salaryNotes: doc.salaryNotes ?? "",
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export function toFinanceItemResponse(doc: FinanceItemDocument): FinanceItem {
  const hasPaymentTracking =
    doc.type === "debt" || doc.type === "credit_card";
  const payments =
    hasPaymentTracking && Array.isArray(doc.payments)
      ? doc.payments.map((payment) => {
          const paidAtValue = payment.paidAt as Date | string | undefined;
          return {
            id: payment._id?.toString() ?? "",
            amount: payment.amount,
            paidAt:
              paidAtValue instanceof Date
                ? paidAtValue.toISOString()
                : new Date(paidAtValue ?? Date.now()).toISOString(),
            note: payment.note ?? "",
            kind: payment.kind,
          } satisfies DebtPaymentRecord;
        })
      : undefined;

  return {
    id: doc._id.toString(),
    type: doc.type,
    investmentCategory:
      doc.type === "investment"
        ? (doc.investmentCategory as FinanceItem["investmentCategory"]) ?? "other"
        : undefined,
    debtCategory:
      doc.type === "debt"
        ? doc.debtCategory === "personal"
          ? "personal"
          : "bank_emi"
        : undefined,
    name: doc.name,
    amount: doc.amount,
    initialAmount:
      hasPaymentTracking ? (doc.initialAmount ?? doc.amount) : undefined,
    amountPaid: hasPaymentTracking ? (doc.amountPaid ?? 0) : undefined,
    paymentStatus:
      hasPaymentTracking
        ? (doc.paymentStatus as FinanceItem["paymentStatus"]) ?? "active"
        : undefined,
    payments,
    interestRate: doc.interestRate ?? undefined,
    creditLimit: doc.type === "credit_card" ? doc.creditLimit ?? undefined : undefined,
    monthlyPayment: doc.monthlyPayment ?? undefined,
    startDate: doc.startDate || undefined,
    endDate: doc.endDate || undefined,
    expectedReturn: doc.expectedReturn ?? undefined,
    notes: doc.notes ?? "",
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export function buildFinanceSummary(
  profile: FinanceProfile,
  items: FinanceItem[]
): FinanceSummary {
  const debts = items.filter((i) => i.type === "debt");
  const creditCards = items.filter((i) => i.type === "credit_card");
  const bankEmiDebts = debts.filter(
    (i) => i.debtCategory !== "personal"
  );
  const personalDebts = debts.filter((i) => i.debtCategory === "personal");
  const investments = items.filter((i) => i.type === "investment");
  const monthlyExpenses = items.filter((i) => i.type === "monthly_expense");
  const insurance = investments.filter((i) => i.investmentCategory === "insurance");
  const sipInvestments = investments.filter((i) => i.investmentCategory === "sip");
  const otherInvestments = investments.filter(
    (i) => (i.investmentCategory ?? "other") === "other"
  );
  const totalBankEmiDebt = bankEmiDebts.reduce((sum, i) => sum + i.amount, 0);
  const totalPersonalDebt = personalDebts.reduce((sum, i) => sum + i.amount, 0);
  const totalCreditCardDebt = creditCards.reduce((sum, i) => sum + i.amount, 0);
  const totalDebt = totalBankEmiDebt + totalPersonalDebt + totalCreditCardDebt;
  const totalInvestments = investments.reduce((sum, i) => sum + i.amount, 0);
  const totalInsurance = insurance.reduce((sum, i) => sum + i.amount, 0);
  const totalSipInvestments = sipInvestments.reduce((sum, i) => sum + i.amount, 0);
  const totalOtherInvestments = otherInvestments.reduce(
    (sum, i) => sum + i.amount,
    0
  );
  const monthlyDebtPayments = debts.reduce(
    (sum, i) => sum + (i.monthlyPayment ?? 0),
    0
  );
  const totalMonthlyCreditCardPayments = creditCards.reduce(
    (sum, i) => sum + (i.monthlyPayment ?? 0),
    0
  );
  const totalMonthlySipInvestments = sipInvestments.reduce(
    (sum, i) => sum + (i.monthlyPayment ?? 0),
    0
  );
  const totalMonthlyExpenses = monthlyExpenses.reduce(
    (sum, i) => sum + i.amount,
    0
  );
  const totalMonthlyOutflow =
    monthlyDebtPayments + totalMonthlyExpenses + totalMonthlyCreditCardPayments;
  const monthlySalary = profile.monthlySalary ?? 0;

  return {
    monthlySalary,
    currency: profile.currency,
    totalDebt,
    totalBankEmiDebt,
    totalPersonalDebt,
    totalCreditCardDebt,
    totalMonthlyCreditCardPayments,
    totalInvestments,
    totalInsurance,
    totalSipInvestments,
    totalOtherInvestments,
    netWorth: totalInvestments - totalDebt,
    monthlyDebtPayments,
    totalMonthlyExpenses,
    totalMonthlyOutflow,
    totalMonthlySipInvestments,
    debtToIncomeRatio:
      monthlySalary > 0 ? monthlyDebtPayments / monthlySalary : 0,
    fixedCostToIncomeRatio:
      monthlySalary > 0 ? totalMonthlyOutflow / monthlySalary : 0,
    investmentToIncomeRatio:
      monthlySalary > 0 ? totalInvestments / (monthlySalary * 12) : 0,
    debtCount: debts.length + creditCards.length,
    bankEmiCount: bankEmiDebts.length,
    personalDebtCount: personalDebts.length,
    creditCardCount: creditCards.length,
    monthlyExpenseCount: monthlyExpenses.length,
    investmentCount: investments.length,
    insuranceCount: insurance.length,
    sipCount: sipInvestments.length,
    otherInvestmentCount: otherInvestments.length,
  };
}

export function toFinanceOverview(
  profileDoc: FinanceProfileDocument,
  itemDocs: FinanceItemDocument[]
): FinanceOverview {
  const profile = toFinanceProfileResponse(profileDoc);
  const items = itemDocs.map(toFinanceItemResponse);
  return {
    profile,
    items,
    summary: buildFinanceSummary(profile, items),
  };
}

function toFinanceAdviceResponse(raw: unknown): FinanceAdviceResponse {
  const report = raw as FinanceAdviceResponse;
  return {
    type: report.type ?? "analysis",
    message: report.message ?? "",
    summary: report.summary,
    healthScore: report.healthScore,
    missingItems: report.missingItems,
    gaps: report.gaps,
    priorities: report.priorities,
    monthlyPlan: report.monthlyPlan,
    savingsPlan: report.savingsPlan,
    tripPlans: report.tripPlans,
    lifePlanning: report.lifePlanning,
    actionItems: report.actionItems,
    tips: report.tips,
  };
}

export function toFinanceAnalysisReportResponse(
  doc: FinanceAnalysisReportDocument
): FinanceAnalysisReport {
  const rootReportId = doc.rootReportId?.toString();
  return {
    id: doc._id.toString(),
    currency: doc.currency ?? "INR",
    healthScore: doc.healthScore ?? undefined,
    summary: doc.summary ?? undefined,
    revisionNote: doc.revisionNote ?? undefined,
    rootReportId: rootReportId ?? doc._id.toString(),
    parentReportId: doc.parentReportId?.toString(),
    version: doc.version ?? 1,
    report: toFinanceAdviceResponse(doc.report),
    createdAt: doc.createdAt.toISOString(),
  };
}

export function toFinanceAnalysisReportSummary(
  doc: FinanceAnalysisReportDocument,
  extras?: {
    chatMessageCount?: number;
    versionCount?: number;
    latestVersionId?: string;
  }
): FinanceAnalysisReportSummary {
  const report = toFinanceAdviceResponse(doc.report);
  const rootReportId = doc.rootReportId?.toString() ?? doc._id.toString();
  return {
    id: doc._id.toString(),
    currency: doc.currency ?? "INR",
    healthScore: doc.healthScore ?? report.healthScore ?? undefined,
    summary: doc.summary ?? report.summary ?? undefined,
    messagePreview: (report.summary ?? report.message).slice(0, 160),
    revisionNote: doc.revisionNote ?? undefined,
    rootReportId,
    parentReportId: doc.parentReportId?.toString(),
    version: doc.version ?? 1,
    versionCount: extras?.versionCount,
    latestVersionId: extras?.latestVersionId,
    chatMessageCount: extras?.chatMessageCount,
    createdAt: doc.createdAt.toISOString(),
  };
}

export function toFinanceGoalResponse(doc: FinanceGoalDocument): FinanceGoal {
  const progress = Array.isArray(doc.progress)
    ? doc.progress.map((entry) => ({
        id: entry._id?.toString() ?? "",
        amount: entry.amount ?? undefined,
        note: entry.note ?? "",
        recordedAt:
          entry.recordedAt instanceof Date
            ? entry.recordedAt.toISOString()
            : new Date(entry.recordedAt ?? Date.now()).toISOString(),
      }))
    : [];

  return {
    id: doc._id.toString(),
    title: doc.title,
    description: doc.description ?? "",
    category: (doc.category as FinanceGoal["category"]) ?? "other",
    targetAmount: doc.targetAmount ?? undefined,
    currentAmount: doc.currentAmount ?? 0,
    currency: doc.currency ?? "INR",
    deadline: doc.deadline || undefined,
    status: (doc.status as FinanceGoal["status"]) ?? "active",
    sourceReportId: doc.sourceReportId?.toString(),
    progress,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export function toFinanceConversationResponse(
  doc: FinanceConversationDocument
): FinanceConversation {
  const messages: FinanceChatTurn[] = Array.isArray(doc.messages)
    ? doc.messages.map((message) => ({
        role: message.role as FinanceChatTurn["role"],
        content: message.content,
        attachments: message.attachments as FinanceChatTurn["attachments"],
        monthlyPlan: message.monthlyPlan as FinanceChatTurn["monthlyPlan"],
      }))
    : [];

  return {
    id: doc._id.toString(),
    reportId: doc.reportId.toString(),
    messages,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export function toHealthProfileResponse(
  doc: HealthProfileDocument
): HealthProfile {
  return {
    id: doc._id.toString(),
    dateOfBirth: doc.dateOfBirth ?? "",
    bloodType: doc.bloodType ?? "",
    heightCm: doc.heightCm ?? undefined,
    weightKg: doc.weightKg ?? undefined,
    allergies: doc.allergies ?? "",
    emergencyContactName: doc.emergencyContactName ?? "",
    emergencyContactPhone: doc.emergencyContactPhone ?? "",
    primaryCareProvider: doc.primaryCareProvider ?? "",
    notes: doc.notes ?? "",
    dietDailyCalorieTarget: doc.dietDailyCalorieTarget ?? 2000,
    dietPlanSummary: doc.dietPlanSummary ?? "",
    exerciseWeeklyGoalMinutes: doc.exerciseWeeklyGoalMinutes ?? 150,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export function toHealthItemResponse(doc: HealthItemDocument): HealthItem {
  return {
    id: doc._id.toString(),
    type: doc.type,
    name: doc.name,
    notes: doc.notes ?? "",
    medicationType: doc.medicationType ?? undefined,
    dosage: doc.dosage || undefined,
    frequency: doc.frequency || undefined,
    prescriber: doc.prescriber || undefined,
    medicationStatus: doc.medicationStatus ?? undefined,
    provider: doc.provider || undefined,
    scheduledAt: doc.scheduledAt || undefined,
    location: doc.location || undefined,
    appointmentStatus: doc.appointmentStatus ?? undefined,
    vitalType: doc.vitalType ?? undefined,
    value: doc.value ?? undefined,
    valueSecondary: doc.valueSecondary ?? undefined,
    unit: doc.unit || undefined,
    recordedAt: doc.recordedAt || undefined,
    conditionStatus: doc.conditionStatus ?? undefined,
    diagnosedDate: doc.diagnosedDate || undefined,
    insuranceType: doc.insuranceType ?? undefined,
    carrier: doc.carrier || undefined,
    policyNumber: doc.policyNumber || undefined,
    deductible: doc.deductible ?? undefined,
    copay: doc.copay ?? undefined,
    renewalDate: doc.renewalDate || undefined,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

function parseIsoDate(value?: string) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function buildHealthSummary(
  profile: HealthProfile,
  items: HealthItem[]
): HealthSummary {
  const medications = items.filter((i) => i.type === "medication");
  const appointments = items.filter((i) => i.type === "appointment");
  const vitals = items.filter((i) => i.type === "vital");
  const conditions = items.filter((i) => i.type === "condition");
  const insurance = items.filter((i) => i.type === "insurance");

  const now = new Date();
  const in30Days = new Date(now);
  in30Days.setDate(in30Days.getDate() + 30);

  const upcomingAppointmentCount = appointments.filter((a) => {
    if (a.appointmentStatus !== "scheduled") return false;
    const date = parseIsoDate(a.scheduledAt);
    return date != null && date >= now && date <= in30Days;
  }).length;

  const weightVitals = vitals
    .filter((v) => v.vitalType === "weight" && v.value != null)
    .sort((a, b) => (b.recordedAt ?? "").localeCompare(a.recordedAt ?? ""));
  const bpVitals = vitals
    .filter(
      (v) =>
        v.vitalType === "blood_pressure" &&
        v.value != null &&
        v.valueSecondary != null
    )
    .sort((a, b) => (b.recordedAt ?? "").localeCompare(a.recordedAt ?? ""));

  const profileComplete = Boolean(
    profile.dateOfBirth || profile.primaryCareProvider || items.length > 0
  );

  return {
    medicationCount: medications.length,
    activeMedicationCount: medications.filter(
      (m) => (m.medicationStatus ?? "active") === "active"
    ).length,
    appointmentCount: appointments.length,
    upcomingAppointmentCount,
    vitalCount: vitals.length,
    latestWeightKg: weightVitals[0]?.value,
    latestSystolic: bpVitals[0]?.value,
    latestDiastolic: bpVitals[0]?.valueSecondary,
    conditionCount: conditions.length,
    activeConditionCount: conditions.filter(
      (c) => (c.conditionStatus ?? "active") === "active"
    ).length,
    insuranceCount: insurance.length,
    profileComplete,
  };
}

export function toHealthOverview(
  profileDoc: HealthProfileDocument,
  itemDocs: HealthItemDocument[]
): HealthOverview {
  const profile = toHealthProfileResponse(profileDoc);
  const items = itemDocs.map(toHealthItemResponse);
  return {
    profile,
    items,
    summary: buildHealthSummary(profile, items),
  };
}

function toHealthAdviceResponse(raw: unknown): HealthAdviceResponse {
  const report = raw as HealthAdviceResponse;
  return {
    type: report.type ?? "analysis",
    message: report.message ?? "",
    summary: report.summary,
    wellnessScore: report.wellnessScore,
    missingItems: report.missingItems,
    gaps: report.gaps,
    priorities: report.priorities,
    carePlan: report.carePlan,
    preventivePlan: report.preventivePlan,
    actionItems: report.actionItems,
    tips: report.tips,
  };
}

export function toHealthAnalysisReportResponse(
  doc: HealthAnalysisReportDocument
): HealthAnalysisReport {
  return {
    id: doc._id.toString(),
    wellnessScore: doc.wellnessScore ?? undefined,
    summary: doc.summary ?? undefined,
    report: toHealthAdviceResponse(doc.report),
    createdAt: doc.createdAt.toISOString(),
  };
}

export function toHealthAnalysisReportSummary(
  doc: HealthAnalysisReportDocument
): HealthAnalysisReportSummary {
  const report = toHealthAdviceResponse(doc.report);
  return {
    id: doc._id.toString(),
    wellnessScore: doc.wellnessScore ?? report.wellnessScore ?? undefined,
    summary: doc.summary ?? report.summary ?? undefined,
    messagePreview: (report.summary ?? report.message).slice(0, 160),
    createdAt: doc.createdAt.toISOString(),
  };
}

export function toDietFoodResponse(doc: DietFoodDocument): DietFood {
  return {
    id: doc._id.toString(),
    name: doc.name,
    category: doc.category ?? "other",
    caloriesPerServing: doc.caloriesPerServing,
    servingSize: doc.servingSize ?? "1 serving",
    unit: doc.unit ?? "serving",
    proteinG: doc.proteinG ?? undefined,
    carbsG: doc.carbsG ?? undefined,
    fatG: doc.fatG ?? undefined,
    notes: doc.notes ?? "",
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export function toDietMealLogResponse(doc: DietMealLogDocument): DietMealLog {
  return {
    id: doc._id.toString(),
    name: doc.name,
    mealType: doc.mealType ?? "snack",
    calories: doc.calories,
    proteinG: doc.proteinG ?? undefined,
    carbsG: doc.carbsG ?? undefined,
    fatG: doc.fatG ?? undefined,
    portionDescription: doc.portionDescription ?? "",
    eatenAt:
      doc.eatenAt instanceof Date
        ? doc.eatenAt.toISOString()
        : new Date(doc.eatenAt).toISOString(),
    source: doc.source ?? "manual",
    attachmentId: doc.attachmentId?.toString(),
    notes: doc.notes ?? "",
    createdAt: doc.createdAt.toISOString(),
  };
}

export function buildDietDaySummary(
  profile: HealthProfile,
  meals: DietMealLog[],
  date: string
) {
  const caloriesConsumed = meals.reduce((sum, m) => sum + m.calories, 0);
  const calorieTarget = profile.dietDailyCalorieTarget ?? 2000;
  return {
    date,
    calorieTarget,
    caloriesConsumed,
    caloriesRemaining: Math.max(0, calorieTarget - caloriesConsumed),
    proteinG: Math.round(meals.reduce((s, m) => s + (m.proteinG ?? 0), 0)),
    carbsG: Math.round(meals.reduce((s, m) => s + (m.carbsG ?? 0), 0)),
    fatG: Math.round(meals.reduce((s, m) => s + (m.fatG ?? 0), 0)),
    mealCount: meals.length,
  };
}

export function toDietConversationResponse(
  doc: DietConversationDocument
): DietConversation {
  const messages = Array.isArray(doc.messages)
    ? doc.messages.map((message) => ({
        role: message.role as "user" | "assistant",
        content: message.content,
        attachments: message.attachments as DietConversation["messages"][0]["attachments"],
        suggestedFoods: message.suggestedFoods as DietConversation["messages"][0]["suggestedFoods"],
        dailyPlan: message.dailyPlan as DietConversation["messages"][0]["dailyPlan"],
      }))
    : [];

  return {
    id: doc._id.toString(),
    messages,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export function toExerciseItemResponse(doc: ExerciseItemDocument): ExerciseItem {
  return {
    id: doc._id.toString(),
    name: doc.name,
    exerciseType: doc.exerciseType ?? "other",
    durationMinutes: doc.durationMinutes ?? undefined,
    frequency: doc.frequency ?? "",
    caloriesBurnEstimate: doc.caloriesBurnEstimate ?? undefined,
    notes: doc.notes ?? "",
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export function toExerciseLogResponse(doc: ExerciseLogDocument): ExerciseLog {
  return {
    id: doc._id.toString(),
    name: doc.name,
    exerciseType: doc.exerciseType ?? "other",
    durationMinutes: doc.durationMinutes ?? undefined,
    caloriesBurned: doc.caloriesBurned ?? undefined,
    loggedAt:
      doc.loggedAt instanceof Date
        ? doc.loggedAt.toISOString()
        : new Date(doc.loggedAt).toISOString(),
    notes: doc.notes ?? "",
    createdAt: doc.createdAt.toISOString(),
  };
}

export function buildExerciseWeekSummary(
  profile: HealthProfile,
  logs: ExerciseLog[]
) {
  const now = new Date();
  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() - 7);
  const recent = logs.filter((log) => new Date(log.loggedAt) >= weekStart);

  return {
    minutesLogged: recent.reduce((s, l) => s + (l.durationMinutes ?? 0), 0),
    weeklyGoalMinutes: profile.exerciseWeeklyGoalMinutes ?? 150,
    sessionsCount: recent.length,
    caloriesBurned: recent.reduce((s, l) => s + (l.caloriesBurned ?? 0), 0),
  };
}

export function toExerciseOverview(
  profileDoc: HealthProfileDocument,
  exerciseDocs: ExerciseItemDocument[],
  logDocs: ExerciseLogDocument[]
): ExerciseOverview {
  const profile = toHealthProfileResponse(profileDoc);
  const exercises = exerciseDocs.map(toExerciseItemResponse);
  const logs = logDocs.map(toExerciseLogResponse);
  return {
    profile,
    exercises,
    logs,
    weekSummary: buildExerciseWeekSummary(profile, logs),
  };
}
