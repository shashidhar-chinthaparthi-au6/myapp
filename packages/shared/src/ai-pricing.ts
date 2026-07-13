import type { AIProviderId } from "./types";

export interface ProviderPricing {
  inputPer1M: number;
  outputPer1M: number;
  currency: "USD";
}

/** Estimated USD pricing for billing display (not live provider invoices). */
export const AI_PROVIDER_PRICING: Record<AIProviderId, ProviderPricing> = {
  sarvam: { inputPer1M: 0.5, outputPer1M: 1.5, currency: "USD" },
  openai: { inputPer1M: 0.15, outputPer1M: 0.6, currency: "USD" },
  anthropic: { inputPer1M: 0.25, outputPer1M: 1.25, currency: "USD" },
};

/** Model-specific overrides where they differ from provider defaults. */
export const AI_MODEL_PRICING: Record<string, Partial<ProviderPricing>> = {
  "gpt-4o": { inputPer1M: 2.5, outputPer1M: 10 },
  "gpt-4.1-mini": { inputPer1M: 0.4, outputPer1M: 1.6 },
  "claude-sonnet-4-20250514": { inputPer1M: 3, outputPer1M: 15 },
  "sarvam-105b": { inputPer1M: 1.2, outputPer1M: 3.6 },
};

export function getModelPricing(
  provider: AIProviderId,
  model: string
): ProviderPricing {
  const base = AI_PROVIDER_PRICING[provider];
  const override = AI_MODEL_PRICING[model];
  return { ...base, ...override, currency: "USD" };
}

export function estimateCostUsd(
  provider: AIProviderId,
  model: string,
  promptTokens: number,
  completionTokens: number
): number {
  const pricing = getModelPricing(provider, model);
  const inputCost = (promptTokens / 1_000_000) * pricing.inputPer1M;
  const outputCost = (completionTokens / 1_000_000) * pricing.outputPer1M;
  return Math.round((inputCost + outputCost) * 1_000_000) / 1_000_000;
}

export function getDefaultMonthlyTokenLimit(provider: AIProviderId): number {
  const envKey = `AI_${provider.toUpperCase()}_MONTHLY_TOKEN_LIMIT`;
  const envVal = process.env[envKey];
  if (envVal) {
    const parsed = Number.parseInt(envVal, 10);
    if (!Number.isNaN(parsed) && parsed > 0) return parsed;
  }
  const global = process.env.AI_DEFAULT_MONTHLY_TOKEN_LIMIT;
  if (global) {
    const parsed = Number.parseInt(global, 10);
    if (!Number.isNaN(parsed) && parsed > 0) return parsed;
  }
  const defaults: Record<AIProviderId, number> = {
    sarvam: 500_000,
    openai: 200_000,
    anthropic: 200_000,
  };
  return defaults[provider];
}

export function getDefaultMonthlyCostLimitUsd(provider: AIProviderId): number {
  const envKey = `AI_${provider.toUpperCase()}_MONTHLY_COST_LIMIT_USD`;
  const envVal = process.env[envKey];
  if (envVal) {
    const parsed = Number.parseFloat(envVal);
    if (!Number.isNaN(parsed) && parsed > 0) return parsed;
  }
  const defaults: Record<AIProviderId, number> = {
    sarvam: 25,
    openai: 20,
    anthropic: 20,
  };
  return defaults[provider];
}

export function getCurrentUsagePeriod(date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function getNextPeriodResetAt(date = new Date()): string {
  const next = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1));
  return next.toISOString();
}
