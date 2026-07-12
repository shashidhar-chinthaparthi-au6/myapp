export type AIProviderId = "sarvam" | "anthropic";

export type ReasoningEffort = "low" | "medium" | "high";

export type MessageRole = "user" | "assistant" | "system";

export interface ChatMessage {
  role: MessageRole;
  content: string;
}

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
}

/** AI agent configuration — multiple per user, scoped to personal or work. */
export interface AgentConfig {
  id: string;
  name: string;
  provider: AIProviderId;
  model: string;
  temperature: number;
  maxTokens?: number;
  reasoningEffort?: ReasoningEffort;
  category: TodoCategory;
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

export interface ApiError {
  error: string;
  details?: unknown;
}
