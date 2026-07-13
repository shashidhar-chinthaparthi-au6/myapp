import { isAIProviderConfigured, providerRegistry } from "@myapp/ai";
import type { AIProviderId } from "@myapp/shared";

export async function assertProviderConfigured(providerId: AIProviderId) {
  const configured = await isAIProviderConfigured(providerId);
  if (!configured) {
    const meta = (await providerRegistry.listProvidersAsync()).find(
      (p) => p.id === providerId
    );
    throw new Error(
      `${meta?.name ?? providerId} is not configured. Add an API key in Settings → AI Providers.`
    );
  }
}
