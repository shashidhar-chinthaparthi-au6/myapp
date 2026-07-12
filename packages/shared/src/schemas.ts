import { z } from "zod";

export const aiProviderIdSchema = z.enum(["sarvam", "openai", "anthropic"]);

export const reasoningEffortSchema = z.enum(["low", "medium", "high"]);

export const createPresetSchema = z.object({
  name: z.string().min(1).max(100),
  provider: aiProviderIdSchema,
  model: z.string().min(1),
  temperature: z.number().min(0).max(2).default(0.5),
  maxTokens: z.number().int().positive().optional(),
  reasoningEffort: reasoningEffortSchema.optional(),
  isDefault: z.boolean().optional(),
});

export const updatePresetSchema = createPresetSchema.partial();

export const chatRequestSchema = z.object({
  message: z.string().min(1).max(32000),
  conversationId: z.string().optional(),
  presetId: z.string().optional(),
  devMode: z.boolean().optional(),
});

export const connectRepoSchema = z.object({
  repoId: z.number(),
  owner: z.string(),
  name: z.string(),
  fullName: z.string(),
  defaultBranch: z.string(),
  url: z.string().url(),
});

export const vercelConnectSchema = z.object({
  token: z.string().min(1),
  projectName: z.string().optional(),
});

export const createAgentRunSchema = z.object({
  prompt: z.string().min(1).max(8000),
  conversationId: z.string().optional(),
  presetId: z.string().optional(),
});

export const mobileAuthSchema = z.object({
  code: z.string().min(1),
});

export const createConversationSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  presetId: z.string().optional(),
});

export type CreatePresetInput = z.infer<typeof createPresetSchema>;
export type UpdatePresetInput = z.infer<typeof updatePresetSchema>;
export type ChatRequestInput = z.infer<typeof chatRequestSchema>;
export type CreateConversationInput = z.infer<typeof createConversationSchema>;
export type ConnectRepoInput = z.infer<typeof connectRepoSchema>;
export type VercelConnectInput = z.infer<typeof vercelConnectSchema>;
export type CreateAgentRunInput = z.infer<typeof createAgentRunSchema>;
export type MobileAuthInput = z.infer<typeof mobileAuthSchema>;
