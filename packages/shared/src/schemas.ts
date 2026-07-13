import { z } from "zod";

export const aiProviderIdSchema = z.enum(["sarvam", "openai", "anthropic"]);

export const reasoningEffortSchema = z.enum(["low", "medium", "high"]);

export const todoCategorySchema = z.enum(["personal", "work"]);

export const agentCategorySchema = z.enum(["personal", "work", "finances", "health"]);

export const todoStatusSchema = z.enum(["todo", "in_progress", "done"]);

export const createPresetSchema = z.object({
  name: z.string().min(1).max(100),
  provider: aiProviderIdSchema,
  model: z.string().min(1),
  temperature: z.number().min(0).max(2).default(0.5),
  maxTokens: z.number().int().positive().optional(),
  reasoningEffort: reasoningEffortSchema.optional(),
  category: agentCategorySchema.default("personal"),
  systemPrompt: z.string().max(4000).optional(),
  isDefault: z.boolean().optional(),
});

export const updatePresetSchema = createPresetSchema.partial();

export const createTodoSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(5000).optional(),
  category: todoCategorySchema,
  status: todoStatusSchema.optional(),
  agentConfigId: z.string().optional(),
});

export const updateTodoSchema = createTodoSchema.partial();

export const createCommentSchema = z.object({
  content: z.string().min(1).max(2000),
});

export const signupSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
  name: z.string().min(1).max(100).optional(),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1).max(128),
});

export const mobileAuthSchema = z.object({
  code: z.string().min(1),
  provider: z.enum(["google", "github", "facebook", "instagram"]).default("github"),
  redirectUri: z.string().url().optional(),
});

export const upsertOAuthProviderSchema = z.object({
  provider: z.enum(["google", "github", "facebook", "instagram"]),
  clientId: z.string().min(1),
  clientSecret: z.string().min(1).optional(),
  enabled: z.boolean().optional(),
});

export const chatAttachmentRefSchema = z.object({
  id: z.string(),
  name: z.string(),
  mimeType: z.string(),
  size: z.number().int().nonnegative(),
  hasText: z.boolean().optional(),
});

export const todoChatTurnSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().max(4000),
  attachments: z.array(chatAttachmentRefSchema).max(5).optional(),
});

export const todoChatRequestSchema = z.object({
  message: z.string().min(1).max(2000),
  category: todoCategorySchema,
  history: z.array(todoChatTurnSchema).max(40).optional(),
  attachmentIds: z.array(z.string()).max(5).optional(),
  mcqAnswer: z
    .object({
      field: z.string(),
      value: z.string(),
    })
    .optional(),
});

export const financeItemTypeSchema = z.enum([
  "debt",
  "investment",
  "monthly_expense",
  "credit_card",
]);

export const investmentCategorySchema = z.enum(["insurance", "sip", "other"]);

export const debtCategorySchema = z.enum(["bank_emi", "personal"]);

export const upsertFinanceProfileSchema = z.object({
  monthlySalary: z.number().min(0),
  currency: z.string().min(1).max(8).default("INR"),
  salaryNotes: z.string().max(2000).optional(),
});

const optionalDateString = z.preprocess(
  (v) => (v === "" || v === null ? undefined : v),
  z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")
    .optional()
);

export const debtPaymentKindSchema = z.enum(["partial", "full"]);

export const recordDebtPaymentSchema = z.object({
  kind: debtPaymentKindSchema,
  amount: z.number().min(0).optional(),
  note: z.string().max(500).optional(),
  paidAt: optionalDateString,
});

export const createFinanceItemSchema = z.object({
  type: financeItemTypeSchema,
  investmentCategory: investmentCategorySchema.optional(),
  debtCategory: debtCategorySchema.optional(),
  name: z.string().min(1).max(200),
  amount: z.number().min(0),
  interestRate: z.number().min(0).max(100).optional(),
  creditLimit: z.number().min(0).optional(),
  monthlyPayment: z.number().min(0).optional(),
  startDate: optionalDateString,
  endDate: optionalDateString,
  expectedReturn: z.number().min(0).max(100).optional(),
  notes: z.string().max(2000).optional(),
});

export const updateFinanceItemSchema = createFinanceItemSchema
  .omit({ type: true })
  .partial()
  .extend({
    type: financeItemTypeSchema.optional(),
  });

export const financeChatTurnSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().max(4000),
  attachments: z.array(chatAttachmentRefSchema).max(5).optional(),
});

export const financeChatRequestSchema = z.object({
  message: z.string().min(1).max(2000),
  history: z.array(financeChatTurnSchema).max(40).optional(),
  attachmentIds: z.array(z.string()).max(5).optional(),
  reportId: z.string().optional(),
});

export const financeGoalCategorySchema = z.enum([
  "savings",
  "debt_payoff",
  "investment",
  "purchase",
  "emergency_fund",
  "travel",
  "retirement",
  "other",
]);

export const financeGoalStatusSchema = z.enum([
  "active",
  "completed",
  "paused",
  "cancelled",
]);

export const createFinanceGoalSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
  category: financeGoalCategorySchema.optional(),
  targetAmount: z.number().min(0).optional(),
  currentAmount: z.number().min(0).optional(),
  currency: z.string().min(1).max(8).optional(),
  deadline: optionalDateString,
  status: financeGoalStatusSchema.optional(),
  sourceReportId: z.string().optional(),
});

export const updateFinanceGoalSchema = createFinanceGoalSchema.partial();

export const recordFinanceGoalProgressSchema = z.object({
  amount: z.number().min(0).optional(),
  note: z.string().max(500).optional(),
  status: financeGoalStatusSchema.optional(),
});

const providerUsageLimitSchema = z.object({
  monthlyTokenLimit: z.number().int().min(1000).max(50_000_000),
  monthlyCostLimitUsd: z.number().min(0).max(10_000).optional(),
});

export const updateAIUsageLimitsSchema = z.object({
  sarvam: providerUsageLimitSchema.optional(),
  openai: providerUsageLimitSchema.optional(),
  anthropic: providerUsageLimitSchema.optional(),
});

export const upsertAIProviderSchema = z.object({
  provider: aiProviderIdSchema,
  apiKey: z.string().min(1).optional(),
  baseUrl: z.string().max(500).optional(),
  maxOutputTokens: z.number().int().min(256).max(128000).optional(),
  enabled: z.boolean().optional(),
  notes: z.string().max(2000).optional(),
});

export const deleteAIProviderSchema = z.object({
  provider: aiProviderIdSchema,
});

export const verifyAIProviderSchema = z.object({
  provider: aiProviderIdSchema,
  apiKey: z.string().min(1).optional(),
  baseUrl: z.string().max(500).optional(),
  useStoredKey: z.boolean().optional(),
});

export type CreatePresetInput = z.infer<typeof createPresetSchema>;
export type UpdatePresetInput = z.infer<typeof updatePresetSchema>;
export type CreateTodoInput = z.infer<typeof createTodoSchema>;
export type UpdateTodoInput = z.infer<typeof updateTodoSchema>;
export type CreateCommentInput = z.infer<typeof createCommentSchema>;
export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type MobileAuthInput = z.infer<typeof mobileAuthSchema>;
export type UpsertOAuthProviderInput = z.infer<typeof upsertOAuthProviderSchema>;
export type TodoChatRequestInput = z.infer<typeof todoChatRequestSchema>;
export type UpsertFinanceProfileInput = z.infer<typeof upsertFinanceProfileSchema>;
export type CreateFinanceItemInput = z.infer<typeof createFinanceItemSchema>;
export type UpdateFinanceItemInput = z.infer<typeof updateFinanceItemSchema>;
export type RecordDebtPaymentInput = z.infer<typeof recordDebtPaymentSchema>;
export type FinanceChatRequestInput = z.infer<typeof financeChatRequestSchema>;
export type CreateFinanceGoalInput = z.infer<typeof createFinanceGoalSchema>;
export type UpdateFinanceGoalInput = z.infer<typeof updateFinanceGoalSchema>;
export type RecordFinanceGoalProgressInput = z.infer<
  typeof recordFinanceGoalProgressSchema
>;
export type UpdateAIUsageLimitsInput = z.infer<typeof updateAIUsageLimitsSchema>;
export type UpsertAIProviderInput = z.infer<typeof upsertAIProviderSchema>;
export type DeleteAIProviderInput = z.infer<typeof deleteAIProviderSchema>;
export type VerifyAIProviderInput = z.infer<typeof verifyAIProviderSchema>;

export const healthItemTypeSchema = z.enum([
  "medication",
  "appointment",
  "vital",
  "condition",
  "insurance",
]);

export const medicationTypeSchema = z.enum(["prescription", "otc", "supplement"]);
export const medicationStatusSchema = z.enum(["active", "paused", "discontinued"]);
export const appointmentStatusSchema = z.enum([
  "scheduled",
  "completed",
  "cancelled",
]);
export const vitalTypeSchema = z.enum([
  "blood_pressure",
  "heart_rate",
  "weight",
  "glucose",
  "sleep",
  "steps",
  "other",
]);
export const conditionStatusSchema = z.enum(["active", "resolved", "monitoring"]);
export const insuranceTypeSchema = z.enum(["health", "dental", "vision", "life"]);

export const upsertHealthProfileSchema = z.object({
  dateOfBirth: z.string().max(10).optional(),
  bloodType: z.string().max(8).optional(),
  heightCm: z.number().min(0).optional(),
  weightKg: z.number().min(0).optional(),
  allergies: z.string().max(2000).optional(),
  emergencyContactName: z.string().max(120).optional(),
  emergencyContactPhone: z.string().max(40).optional(),
  primaryCareProvider: z.string().max(200).optional(),
  notes: z.string().max(2000).optional(),
  dietDailyCalorieTarget: z.number().min(500).max(10000).optional(),
  dietPlanSummary: z.string().max(2000).optional(),
  exerciseWeeklyGoalMinutes: z.number().min(0).max(2000).optional(),
});

export const createHealthItemSchema = z.object({
  type: healthItemTypeSchema,
  name: z.string().min(1).max(200),
  notes: z.string().max(2000).optional(),
  medicationType: medicationTypeSchema.optional(),
  dosage: z.string().max(120).optional(),
  frequency: z.string().max(120).optional(),
  prescriber: z.string().max(200).optional(),
  medicationStatus: medicationStatusSchema.optional(),
  provider: z.string().max(200).optional(),
  scheduledAt: z.string().max(30).optional(),
  location: z.string().max(300).optional(),
  appointmentStatus: appointmentStatusSchema.optional(),
  vitalType: vitalTypeSchema.optional(),
  value: z.number().optional(),
  valueSecondary: z.number().optional(),
  unit: z.string().max(32).optional(),
  recordedAt: z.string().max(30).optional(),
  conditionStatus: conditionStatusSchema.optional(),
  diagnosedDate: optionalDateString,
  insuranceType: insuranceTypeSchema.optional(),
  carrier: z.string().max(200).optional(),
  policyNumber: z.string().max(120).optional(),
  deductible: z.number().min(0).optional(),
  copay: z.number().min(0).optional(),
  renewalDate: optionalDateString,
});

export const updateHealthItemSchema = createHealthItemSchema
  .omit({ type: true })
  .partial()
  .extend({
    type: healthItemTypeSchema.optional(),
  });

export const healthChatTurnSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string(),
});

export const healthChatRequestSchema = z.object({
  message: z.string().min(1).max(8000),
  history: z.array(healthChatTurnSchema).max(50).optional(),
  attachmentIds: z.array(z.string()).max(5).optional(),
});

export type UpsertHealthProfileInput = z.infer<typeof upsertHealthProfileSchema>;
export type CreateHealthItemInput = z.infer<typeof createHealthItemSchema>;
export type UpdateHealthItemInput = z.infer<typeof updateHealthItemSchema>;
export type HealthChatRequestInput = z.infer<typeof healthChatRequestSchema>;

export const mealTypeSchema = z.enum(["breakfast", "lunch", "dinner", "snack"]);
export const exerciseTypeSchema = z.enum([
  "cardio",
  "strength",
  "flexibility",
  "sports",
  "other",
]);

export const createDietFoodSchema = z.object({
  name: z.string().min(1).max(200),
  category: z.string().max(80).optional(),
  caloriesPerServing: z.number().min(0),
  servingSize: z.string().max(80).optional(),
  unit: z.string().max(40).optional(),
  proteinG: z.number().min(0).optional(),
  carbsG: z.number().min(0).optional(),
  fatG: z.number().min(0).optional(),
  notes: z.string().max(1000).optional(),
});

export const updateDietFoodSchema = createDietFoodSchema.partial();

export const createDietMealLogSchema = z.object({
  name: z.string().min(1).max(200),
  mealType: mealTypeSchema.optional(),
  calories: z.number().min(0),
  proteinG: z.number().min(0).optional(),
  carbsG: z.number().min(0).optional(),
  fatG: z.number().min(0).optional(),
  portionDescription: z.string().max(200).optional(),
  eatenAt: z.string().datetime().optional(),
  notes: z.string().max(1000).optional(),
  source: z.enum(["manual", "image_scan", "chat"]).optional(),
  attachmentId: z.string().optional(),
});

export const updateDietMealLogSchema = createDietMealLogSchema.partial();

export const scanFoodImageSchema = z.object({
  attachmentId: z.string().min(1),
  mealType: mealTypeSchema.optional(),
  eatenAt: z.string().datetime().optional(),
  notes: z.string().max(1000).optional(),
});

export const dietChatTurnSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string(),
});

export const dietChatRequestSchema = z.object({
  message: z.string().min(1).max(8000),
  history: z.array(dietChatTurnSchema).max(50).optional(),
  attachmentIds: z.array(z.string()).max(5).optional(),
});

export const createExerciseItemSchema = z.object({
  name: z.string().min(1).max(200),
  exerciseType: exerciseTypeSchema.optional(),
  durationMinutes: z.number().min(0).optional(),
  frequency: z.string().max(120).optional(),
  caloriesBurnEstimate: z.number().min(0).optional(),
  notes: z.string().max(1000).optional(),
});

export const updateExerciseItemSchema = createExerciseItemSchema.partial();

export const createExerciseLogSchema = z.object({
  name: z.string().min(1).max(200),
  exerciseType: exerciseTypeSchema.optional(),
  durationMinutes: z.number().min(0).optional(),
  caloriesBurned: z.number().min(0).optional(),
  loggedAt: z.string().datetime().optional(),
  notes: z.string().max(1000).optional(),
});

export const updateExerciseLogSchema = createExerciseLogSchema.partial();

export type CreateDietFoodInput = z.infer<typeof createDietFoodSchema>;
export type UpdateDietFoodInput = z.infer<typeof updateDietFoodSchema>;
export type CreateDietMealLogInput = z.infer<typeof createDietMealLogSchema>;
export type UpdateDietMealLogInput = z.infer<typeof updateDietMealLogSchema>;
export type ScanFoodImageInput = z.infer<typeof scanFoodImageSchema>;
export type DietChatRequestInput = z.infer<typeof dietChatRequestSchema>;
export type CreateExerciseItemInput = z.infer<typeof createExerciseItemSchema>;
export type UpdateExerciseItemInput = z.infer<typeof updateExerciseItemSchema>;
export type CreateExerciseLogInput = z.infer<typeof createExerciseLogSchema>;
export type UpdateExerciseLogInput = z.infer<typeof updateExerciseLogSchema>;
