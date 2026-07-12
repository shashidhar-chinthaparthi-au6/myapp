export type AIProviderId = "sarvam" | "openai" | "anthropic";

export type ReasoningEffort = "low" | "medium" | "high";

export type MessageRole = "user" | "assistant" | "system";

export interface ChatMessage {
  role: MessageRole;
  content: string;
}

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
}

export interface AIPreset {
  id: string;
  name: string;
  provider: AIProviderId;
  model: string;
  temperature: number;
  maxTokens?: number;
  reasoningEffort?: ReasoningEffort;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ConversationSummary {
  id: string;
  title: string;
  presetId?: string;
  messageCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface Conversation extends ConversationSummary {
  messages: ChatMessage[];
}

export interface ChatRequest {
  message: string;
  conversationId?: string;
  presetId?: string;
  devMode?: boolean;
}

export interface AuthUser {
  id: string;
  email: string;
  name?: string;
  image?: string;
  githubUsername?: string;
}

export interface ConnectedRepo {
  id: number;
  owner: string;
  name: string;
  fullName: string;
  defaultBranch: string;
  url: string;
}

export interface IntegrationStatus {
  github: {
    connected: boolean;
    username?: string;
  };
  vercel: {
    connected: boolean;
    projectName?: string;
  };
  repo?: ConnectedRepo;
}

export interface GitHubRepo {
  id: number;
  name: string;
  fullName: string;
  owner: string;
  defaultBranch: string;
  url: string;
  private: boolean;
}

export interface VercelProject {
  id: string;
  name: string;
  framework: string | null;
}

export type AgentRunStatus =
  | "pending"
  | "running"
  | "completed"
  | "failed"
  | "awaiting_approval"
  | "rejected";

export interface AgentRun {
  id: string;
  prompt: string;
  status: AgentRunStatus;
  repoUrl?: string;
  repoFullName?: string;
  branch?: string;
  commitSha?: string;
  commitMessage?: string;
  diffSummary?: string;
  diffContent?: string;
  deployUrl?: string;
  logs: string[];
  error?: string;
  approvedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ApiError {
  error: string;
  details?: unknown;
}
