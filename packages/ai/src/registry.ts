import type { AIProviderId } from "@myapp/shared";
import { AnthropicProvider } from "./providers/anthropic";
import { OpenAIProvider } from "./providers/openai";
import { SarvamProvider } from "./providers/sarvam";
import { isAIProviderConfigured } from "./credentials";
import type { AIProvider, ProviderRegistry } from "./types";

const providers: Record<AIProviderId, AIProvider> = {
  sarvam: new SarvamProvider(),
  openai: new OpenAIProvider(),
  anthropic: new AnthropicProvider(),
};

const PROVIDER_META: Record<
  AIProviderId,
  { defaultBaseUrl: string }
> = {
  sarvam: { defaultBaseUrl: "https://api.sarvam.ai/v1" },
  openai: { defaultBaseUrl: "https://api.openai.com/v1" },
  anthropic: { defaultBaseUrl: "https://api.anthropic.com/v1" },
};

export const providerRegistry: ProviderRegistry = {
  listProviders() {
    return Object.values(providers).map((p) => ({
      id: p.id,
      name: p.name,
      models: p.models,
      configured: false,
      defaultBaseUrl: PROVIDER_META[p.id].defaultBaseUrl,
    }));
  },

  async listProvidersAsync() {
    return Promise.all(
      Object.values(providers).map(async (p) => ({
        id: p.id,
        name: p.name,
        models: p.models,
        configured: await isAIProviderConfigured(p.id),
        defaultBaseUrl: PROVIDER_META[p.id].defaultBaseUrl,
      }))
    );
  },

  getProvider(id: AIProviderId) {
    const provider = providers[id];
    if (!provider) throw new Error(`Unknown provider: ${id}`);
    return provider;
  },
};

export async function getDefaultProviderAsync() {
  for (const id of ["sarvam", "openai", "anthropic"] as AIProviderId[]) {
    if (await isAIProviderConfigured(id)) {
      return providers[id];
    }
  }
  throw new Error(
    "No AI provider is configured. Add API keys in Settings → AI Providers."
  );
}

/** @deprecated Use getDefaultProviderAsync — sync check cannot read DB keys */
export function getDefaultProvider() {
  throw new Error("Use getDefaultProviderAsync() for DB-backed provider config");
}
