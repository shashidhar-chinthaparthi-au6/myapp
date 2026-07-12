import type {
  AIProviderId,
  ChatMessage,
  ModelInfo,
  ProviderInfo,
  ReasoningEffort,
} from "@myapp/shared";

export type { ChatMessage } from "@myapp/shared";

export interface ChatOptions {
  model: string;
  temperature?: number;
  maxTokens?: number;
  reasoningEffort?: ReasoningEffort;
}

export interface AIProvider {
  id: AIProviderId;
  name: string;
  models: ModelInfo[];
  isConfigured(): boolean;
  chat(
    messages: ChatMessage[],
    options: ChatOptions
  ): AsyncGenerator<string>;
}

export interface ProviderRegistry {
  listProviders(): ProviderInfo[];
  getProvider(id: AIProviderId): AIProvider;
}
