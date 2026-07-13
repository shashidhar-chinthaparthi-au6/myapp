export type AIProviderId = "sarvam" | "openai" | "anthropic";

export type ReasoningEffort = "low" | "medium" | "high";

export type MessageRole = "user" | "assistant" | "system";

export interface ChatImagePart {
  mimeType: string;
  data: string;
}

export interface ChatMessage {
  role: MessageRole;
  content: string;
  images?: ChatImagePart[];
}

export type ChatFeature = "todos" | "finances" | "health";

export interface ChatAttachmentRef {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  hasText?: boolean;
}

export type ChatAttachmentUploadResponse = {
  attachment: ChatAttachmentRef;
};

export type UploadableChatFile =
  | Blob
  | File
  | {
      uri: string;
      name: string;
      type: string;
    };

export interface TodoChatMcqOption {
  id: string;
  label: string;
}

export interface TodoChatMcq {
  question: string;
  field: string;
  options: TodoChatMcqOption[];
}

export interface TodoChatTurn {
  role: "user" | "assistant";
  content: string;
  attachments?: ChatAttachmentRef[];
}

export type TodoChatResponseType =
  | "message"
  | "mcq"
  | "todo_created"
  | "todos_created";

export interface TodoChatResponse {
  type: TodoChatResponseType;
  message: string;
  mcq?: TodoChatMcq;
  todo?: Todo;
  todos?: Todo[];
}

export type TodoCategory = "personal" | "work";

export type AgentCategory = "personal" | "work" | "finances" | "health";

export type FinanceItemType =
  | "debt"
  | "investment"
  | "monthly_expense"
  | "credit_card";

export type InvestmentCategory = "insurance" | "sip" | "other";

export type DebtCategory = "bank_emi" | "personal";

export type DebtPaymentStatus = "active" | "partially_paid" | "fully_paid";

export type DebtPaymentKind = "partial" | "full";

export interface DebtPaymentRecord {
  id: string;
  amount: number;
  paidAt: string;
  note: string;
  kind: DebtPaymentKind;
}

export type TodoStatus = "todo" | "in_progress" | "done";

export interface ModelInfo {
  id: string;
  name: string;
  contextWindow: number;
}

export interface ProviderInfo {
  id: AIProviderId;
  name: string;
  models: ModelInfo[];
  configured: boolean;
  defaultBaseUrl: string;
}

export type AIProviderConfigAction =
  | "created"
  | "updated"
  | "deleted"
  | "enabled"
  | "disabled"
  | "key_changed"
  | "verified";

export interface AIProviderVerifyResponse {
  valid: boolean;
  provider: AIProviderId;
  message: string;
  models: ModelInfo[];
  verifiedAt: string;
}

export interface AIProviderConfigSnapshot {
  enabled: boolean;
  hasApiKey: boolean;
  apiKeyHint: string;
  baseUrl: string;
  maxOutputTokens?: number;
  notes: string;
}

export interface AIProviderSetting {
  provider: AIProviderId;
  name: string;
  configured: boolean;
  enabled: boolean;
  hasApiKey: boolean;
  apiKeyHint: string;
  baseUrl: string;
  defaultBaseUrl: string;
  maxOutputTokens?: number;
  notes: string;
  models: ModelInfo[];
  lastVerifiedAt?: string;
  verificationMessage?: string;
  updatedAt?: string;
}

export interface AIProviderConfigHistoryEntry {
  id: string;
  provider: AIProviderId;
  action: AIProviderConfigAction;
  summary: string;
  changedByName?: string;
  snapshot: AIProviderConfigSnapshot;
  previousSnapshot?: AIProviderConfigSnapshot;
  createdAt: string;
}

/** AI agent configuration — multiple per user, scoped by category. */
export interface AgentConfig {
  id: string;
  name: string;
  provider: AIProviderId;
  model: string;
  temperature: number;
  maxTokens?: number;
  reasoningEffort?: ReasoningEffort;
  category: AgentCategory;
  systemPrompt?: string;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

/** @deprecated Use AgentConfig */
export type AIPreset = AgentConfig;

export interface Todo {
  id: string;
  title: string;
  description: string;
  category: TodoCategory;
  status: TodoStatus;
  agentConfigId?: string;
  commentCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface TodoDetail extends Todo {
  comments: Comment[];
}

export interface Comment {
  id: string;
  todoId: string;
  content: string;
  authorName: string;
  createdAt: string;
  updatedAt: string;
}

export type OAuthProviderId = "google" | "github" | "facebook" | "instagram";

export interface AuthProviderInfo {
  id: "email" | OAuthProviderId;
  name: string;
  configured: boolean;
  clientId?: string;
}

export interface OAuthProviderSetting {
  provider: OAuthProviderId;
  name: string;
  clientId: string;
  hasSecret: boolean;
  enabled: boolean;
  configured: boolean;
  source: "database" | "environment" | "none";
  callbackUrl: string;
}

export interface AuthUser {
  id: string;
  email: string;
  name?: string;
  image?: string;
  githubUsername?: string;
}

export interface FinanceProfile {
  id: string;
  monthlySalary: number;
  currency: string;
  salaryNotes: string;
  createdAt: string;
  updatedAt: string;
}

export interface FinanceItem {
  id: string;
  type: FinanceItemType;
  investmentCategory?: InvestmentCategory;
  debtCategory?: DebtCategory;
  name: string;
  amount: number;
  /** Original debt amount when first created */
  initialAmount?: number;
  /** Total amount paid so far */
  amountPaid?: number;
  paymentStatus?: DebtPaymentStatus;
  payments?: DebtPaymentRecord[];
  interestRate?: number;
  /** Credit limit, mainly for credit cards */
  creditLimit?: number;
  monthlyPayment?: number;
  /** Loan start date (YYYY-MM-DD), mainly for bank EMIs */
  startDate?: string;
  /** Loan end / maturity date (YYYY-MM-DD), mainly for bank EMIs */
  endDate?: string;
  expectedReturn?: number;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface FinanceSummary {
  monthlySalary: number;
  currency: string;
  totalDebt: number;
  totalBankEmiDebt: number;
  totalPersonalDebt: number;
  totalCreditCardDebt: number;
  totalMonthlyCreditCardPayments: number;
  totalInvestments: number;
  totalInsurance: number;
  totalSipInvestments: number;
  totalOtherInvestments: number;
  totalMonthlySipInvestments: number;
  netWorth: number;
  monthlyDebtPayments: number;
  totalMonthlyExpenses: number;
  totalMonthlyOutflow: number;
  debtToIncomeRatio: number;
  fixedCostToIncomeRatio: number;
  investmentToIncomeRatio: number;
  debtCount: number;
  bankEmiCount: number;
  personalDebtCount: number;
  creditCardCount: number;
  monthlyExpenseCount: number;
  investmentCount: number;
  insuranceCount: number;
  sipCount: number;
  otherInvestmentCount: number;
}

export interface FinanceOverview {
  profile: FinanceProfile;
  items: FinanceItem[];
  summary: FinanceSummary;
}

export interface FinanceChatTurn {
  role: "user" | "assistant";
  content: string;
  attachments?: ChatAttachmentRef[];
  monthlyPlan?: FinanceMonthlyPlanItem[];
}

export interface FinanceMonthlyPlanItem {
  category: string;
  amount: number;
  percentage?: number;
  note?: string;
}

export interface FinanceTripPlan {
  destination: string;
  timeframe: string;
  estimatedBudget: number;
  note?: string;
}

export type FinanceGoalCategory =
  | "savings"
  | "debt_payoff"
  | "investment"
  | "purchase"
  | "emergency_fund"
  | "travel"
  | "retirement"
  | "other";

export type FinanceGoalStatus = "active" | "completed" | "paused" | "cancelled";

export interface FinanceGoalProgressEntry {
  id: string;
  amount?: number;
  note: string;
  recordedAt: string;
}

export interface FinanceGoal {
  id: string;
  title: string;
  description: string;
  category: FinanceGoalCategory;
  targetAmount?: number;
  currentAmount: number;
  currency: string;
  deadline?: string;
  status: FinanceGoalStatus;
  sourceReportId?: string;
  progress: FinanceGoalProgressEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface FinanceSuggestedGoal {
  title: string;
  description?: string;
  category: FinanceGoalCategory;
  targetAmount?: number;
  deadline?: string;
}

export interface FinanceConversation {
  id: string;
  reportId: string;
  messages: FinanceChatTurn[];
  createdAt: string;
  updatedAt: string;
}

export interface FinanceAdviceResponse {
  type: "advice" | "analysis" | "message";
  message: string;
  summary?: string;
  healthScore?: number;
  missingItems?: string[];
  gaps?: string[];
  priorities?: string[];
  monthlyPlan?: FinanceMonthlyPlanItem[];
  savingsPlan?: string[];
  tripPlans?: FinanceTripPlan[];
  lifePlanning?: string[];
  actionItems?: string[];
  tips?: string[];
  suggestedGoals?: FinanceSuggestedGoal[];
}

export interface FinanceAnalysisReport {
  id: string;
  currency: string;
  healthScore?: number;
  summary?: string;
  revisionNote?: string;
  rootReportId?: string;
  parentReportId?: string;
  version: number;
  report: FinanceAdviceResponse;
  createdAt: string;
}

export interface FinanceAnalysisReportSummary {
  id: string;
  currency: string;
  healthScore?: number;
  summary?: string;
  messagePreview: string;
  revisionNote?: string;
  rootReportId?: string;
  parentReportId?: string;
  version: number;
  versionCount?: number;
  latestVersionId?: string;
  chatMessageCount?: number;
  createdAt: string;
}

export type HealthItemType =
  | "medication"
  | "appointment"
  | "vital"
  | "condition"
  | "insurance";

export type MedicationType = "prescription" | "otc" | "supplement";
export type MedicationStatus = "active" | "paused" | "discontinued";
export type AppointmentStatus = "scheduled" | "completed" | "cancelled";
export type VitalType =
  | "blood_pressure"
  | "heart_rate"
  | "weight"
  | "glucose"
  | "sleep"
  | "steps"
  | "other";
export type ConditionStatus = "active" | "resolved" | "monitoring";
export type InsuranceType = "health" | "dental" | "vision" | "life";

export interface HealthProfile {
  id: string;
  dateOfBirth: string;
  bloodType: string;
  heightCm?: number;
  weightKg?: number;
  allergies: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  primaryCareProvider: string;
  notes: string;
  dietDailyCalorieTarget: number;
  dietPlanSummary: string;
  exerciseWeeklyGoalMinutes: number;
  createdAt: string;
  updatedAt: string;
}

export interface HealthItem {
  id: string;
  type: HealthItemType;
  name: string;
  notes: string;
  medicationType?: MedicationType;
  dosage?: string;
  frequency?: string;
  prescriber?: string;
  medicationStatus?: MedicationStatus;
  provider?: string;
  scheduledAt?: string;
  location?: string;
  appointmentStatus?: AppointmentStatus;
  vitalType?: VitalType;
  value?: number;
  valueSecondary?: number;
  unit?: string;
  recordedAt?: string;
  conditionStatus?: ConditionStatus;
  diagnosedDate?: string;
  insuranceType?: InsuranceType;
  carrier?: string;
  policyNumber?: string;
  deductible?: number;
  copay?: number;
  renewalDate?: string;
  createdAt: string;
  updatedAt: string;
}

export interface HealthSummary {
  medicationCount: number;
  activeMedicationCount: number;
  appointmentCount: number;
  upcomingAppointmentCount: number;
  vitalCount: number;
  latestWeightKg?: number;
  latestSystolic?: number;
  latestDiastolic?: number;
  conditionCount: number;
  activeConditionCount: number;
  insuranceCount: number;
  profileComplete: boolean;
}

export interface HealthOverview {
  profile: HealthProfile;
  items: HealthItem[];
  summary: HealthSummary;
}

export interface HealthChatTurn {
  role: "user" | "assistant";
  content: string;
  attachments?: ChatAttachmentRef[];
}

export interface HealthCarePlanItem {
  category: string;
  action: string;
  frequency?: string;
  note?: string;
}

export interface HealthAdviceResponse {
  type: "advice" | "analysis" | "message";
  message: string;
  summary?: string;
  wellnessScore?: number;
  missingItems?: string[];
  gaps?: string[];
  priorities?: string[];
  carePlan?: HealthCarePlanItem[];
  preventivePlan?: string[];
  actionItems?: string[];
  tips?: string[];
}

export interface HealthAnalysisReport {
  id: string;
  wellnessScore?: number;
  summary?: string;
  report: HealthAdviceResponse;
  createdAt: string;
}

export interface HealthAnalysisReportSummary {
  id: string;
  wellnessScore?: number;
  summary?: string;
  messagePreview: string;
  createdAt: string;
}

export type MealType = "breakfast" | "lunch" | "dinner" | "snack";
export type MealLogSource = "manual" | "image_scan" | "chat";
export type ExerciseType =
  | "cardio"
  | "strength"
  | "flexibility"
  | "sports"
  | "other";

export interface DietFood {
  id: string;
  name: string;
  category: string;
  caloriesPerServing: number;
  servingSize: string;
  unit: string;
  proteinG?: number;
  carbsG?: number;
  fatG?: number;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface DietMealLog {
  id: string;
  name: string;
  mealType: MealType;
  calories: number;
  proteinG?: number;
  carbsG?: number;
  fatG?: number;
  portionDescription: string;
  eatenAt: string;
  source: MealLogSource;
  attachmentId?: string;
  notes: string;
  createdAt: string;
}

export interface DietSuggestedFood {
  name: string;
  category?: string;
  caloriesPerServing: number;
  servingSize?: string;
  unit?: string;
  proteinG?: number;
  carbsG?: number;
  fatG?: number;
  notes?: string;
}

export interface DietDailyPlanItem {
  mealType: MealType;
  name: string;
  calories: number;
  portion?: string;
  note?: string;
}

export interface DietChatTurn {
  role: "user" | "assistant";
  content: string;
  attachments?: ChatAttachmentRef[];
  suggestedFoods?: DietSuggestedFood[];
  dailyPlan?: DietDailyPlanItem[];
}

export interface DietMealToLog {
  name: string;
  mealType: MealType;
  calories: number;
  proteinG?: number;
  carbsG?: number;
  fatG?: number;
  portionDescription?: string;
  notes?: string;
}

export interface DietAdviceResponse {
  type: "advice" | "message";
  message: string;
  summary?: string;
  suggestedFoods?: DietSuggestedFood[];
  dailyPlan?: DietDailyPlanItem[];
  mealToLog?: DietMealToLog;
}

export interface DietDaySummary {
  date: string;
  calorieTarget: number;
  caloriesConsumed: number;
  caloriesRemaining: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  mealCount: number;
}

export interface DietOverview {
  profile: HealthProfile;
  foods: DietFood[];
  meals: DietMealLog[];
  daySummary: DietDaySummary;
  conversationMessageCount: number;
}

export interface DietHistoryResponse {
  days: DietDaySummary[];
}

export interface FoodScanResult {
  meal: DietMealLog;
  estimate: {
    name: string;
    calories: number;
    proteinG?: number;
    carbsG?: number;
    fatG?: number;
    portionDescription: string;
    confidence: "low" | "medium" | "high";
  };
}

export interface DietConversation {
  id: string;
  messages: DietChatTurn[];
  createdAt: string;
  updatedAt: string;
}

export interface ExerciseItem {
  id: string;
  name: string;
  exerciseType: ExerciseType;
  durationMinutes?: number;
  frequency: string;
  caloriesBurnEstimate?: number;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface ExerciseLog {
  id: string;
  name: string;
  exerciseType: ExerciseType;
  durationMinutes?: number;
  caloriesBurned?: number;
  loggedAt: string;
  notes: string;
  createdAt: string;
}

export interface ExerciseWeekSummary {
  minutesLogged: number;
  weeklyGoalMinutes: number;
  sessionsCount: number;
  caloriesBurned: number;
}

export interface ExerciseOverview {
  profile: HealthProfile;
  exercises: ExerciseItem[];
  logs: ExerciseLog[];
  weekSummary: ExerciseWeekSummary;
}

export interface ApiError {
  error: string;
  code?: string;
  details?: unknown;
}

export type AIUsageFeature = "todos" | "finances" | "health" | "other";

export interface ProviderUsageLimit {
  monthlyTokenLimit: number;
  monthlyCostLimitUsd?: number;
}

export interface AIUsageLimitsConfig {
  sarvam: ProviderUsageLimit;
  openai: ProviderUsageLimit;
  anthropic: ProviderUsageLimit;
}

export interface ProviderUsageSummary {
  provider: AIProviderId;
  period: string;
  requestCount: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
  limits: ProviderUsageLimit;
  tokenLimitPercent: number;
  costLimitPercent: number;
  isOverTokenLimit: boolean;
  isOverCostLimit: boolean;
}

export interface AIUsageLogEntry {
  id: string;
  provider: AIProviderId;
  model: string;
  feature: AIUsageFeature;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
  createdAt: string;
}

export interface AIUsageSummary {
  period: string;
  resetsAt: string;
  providers: ProviderUsageSummary[];
  totalTokens: number;
  totalCostUsd: number;
  recentLogs: AIUsageLogEntry[];
}

export interface UsageLimitExceededDetails {
  provider: AIProviderId;
  usedTokens: number;
  limitTokens: number;
  usedCostUsd: number;
  limitCostUsd?: number;
  resetsAt: string;
  message: string;
}
