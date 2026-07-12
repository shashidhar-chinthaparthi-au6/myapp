import type { AIProviderId } from "@myapp/shared";
import { AnthropicProvider } from "./providers/anthropic";
import { OpenAIProvider } from "./providers/openai";
import { SarvamProvider } from "./providers/sarvam";
import type { AIProvider, ProviderRegistry } from "./types";

const providers: Record<AIProviderId, AIProvider> = {
  sarvam: new SarvamProvider(),
  openai: new OpenAIProvider(),
  anthropic: new AnthropicProvider(),
};

export const providerRegistry: ProviderRegistry = {
  listProviders() {
    return Object.values(providers).map((p) => ({
      id: p.id,
      name: p.name,
      models: p.models,
      configured: p.isConfigured(),
    }));
  },

  getProvider(id: AIProviderId) {
    const provider = providers[id];
    if (!provider) throw new Error(`Unknown provider: ${id}`);
    return provider;
  },
};

export function getDefaultProvider() {
  if (providers.sarvam.isConfigured()) return providers.sarvam;
  if (providers.openai.isConfigured()) return providers.openai;
  if (providers.anthropic.isConfigured()) return providers.anthropic;
  throw new Error("No AI provider is configured");
}
