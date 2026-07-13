import type { AIProviderId } from "@myapp/shared";

export interface AIProviderRuntimeSettings {
  apiKey: string;
  baseUrl?: string;
  maxOutputTokens?: number;
}

export type AICredentialGetter = (
  id: AIProviderId
) => Promise<AIProviderRuntimeSettings | null>;

let credentialGetter: AICredentialGetter | null = null;

export function setAICredentialGetter(getter: AICredentialGetter) {
  credentialGetter = getter;
}

const DEFAULT_BASE_URLS: Partial<Record<AIProviderId, string>> = {
  sarvam: "https://api.sarvam.ai/v1",
  openai: "https://api.openai.com/v1",
};

export async function resolveAIProviderSettings(
  id: AIProviderId
): Promise<AIProviderRuntimeSettings | null> {
  if (credentialGetter) {
    const settings = await credentialGetter(id);
    if (settings?.apiKey) {
      return {
        apiKey: settings.apiKey,
        baseUrl: settings.baseUrl || DEFAULT_BASE_URLS[id],
        maxOutputTokens: settings.maxOutputTokens,
      };
    }
  }
  return null;
}

export async function isAIProviderConfigured(
  id: AIProviderId
): Promise<boolean> {
  const settings = await resolveAIProviderSettings(id);
  return Boolean(settings?.apiKey);
}
