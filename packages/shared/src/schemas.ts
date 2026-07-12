import { z } from "zod";

export const aiProviderIdSchema = z.enum(["sarvam", "anthropic"]);

export const reasoningEffortSchema = z.enum(["low", "medium", "high"]);

export const todoCategorySchema = z.enum(["personal", "work"]);

export const todoStatusSchema = z.enum(["todo", "in_progress", "done"]);

export const createPresetSchema = z.object({
  name: z.string().min(1).max(100),
  provider: aiProviderIdSchema,
  model: z.string().min(1),
  temperature: z.number().min(0).max(2).default(0.5),
  maxTokens: z.number().int().positive().optional(),
  reasoningEffort: reasoningEffortSchema.optional(),
  category: todoCategorySchema.default("personal"),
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

export const todoChatTurnSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().max(4000),
});

export const todoChatRequestSchema = z.object({
  message: z.string().min(1).max(2000),
  category: todoCategorySchema,
  history: z.array(todoChatTurnSchema).max(40).optional(),
  mcqAnswer: z
    .object({
      field: z.string(),
      value: z.string(),
    })
    .optional(),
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
