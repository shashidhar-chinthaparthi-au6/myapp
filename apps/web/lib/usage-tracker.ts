import { collectChat } from "@myapp/ai";
import type { AIProvider } from "@myapp/ai";
import { AIUsageLimits, AIUsageLog, connectDB } from "@myapp/db";
import type { UserDocument } from "@myapp/db";
import type {
  AIProviderId,
  AIUsageFeature,
  AIUsageLimitsConfig,
  AIUsageLogEntry,
  AIUsageSummary,
  ChatMessage,
  ProviderUsageSummary,
  UsageLimitExceededDetails,
} from "@myapp/shared";
import {
  estimateCostUsd,
  estimateTokens,
  getCurrentUsagePeriod,
  getDefaultMonthlyCostLimitUsd,
  getDefaultMonthlyTokenLimit,
  getNextPeriodResetAt,
  sumMessageTokens,
} from "@myapp/shared";
import type { ChatOptions } from "@myapp/ai";

export class UsageLimitExceededError extends Error {
  code = "USAGE_LIMIT_EXCEEDED" as const;
  details: UsageLimitExceededDetails;

  constructor(details: UsageLimitExceededDetails) {
    super(details.message);
    this.name = "UsageLimitExceededError";
    this.details = details;
  }
}

function defaultLimits(): AIUsageLimitsConfig {
  return {
    sarvam: {
      monthlyTokenLimit: getDefaultMonthlyTokenLimit("sarvam"),
      monthlyCostLimitUsd: getDefaultMonthlyCostLimitUsd("sarvam"),
    },
    openai: {
      monthlyTokenLimit: getDefaultMonthlyTokenLimit("openai"),
      monthlyCostLimitUsd: getDefaultMonthlyCostLimitUsd("openai"),
    },
    anthropic: {
      monthlyTokenLimit: getDefaultMonthlyTokenLimit("anthropic"),
      monthlyCostLimitUsd: getDefaultMonthlyCostLimitUsd("anthropic"),
    },
  };
}

export async function getUserUsageLimits(
  userId: UserDocument["_id"]
): Promise<AIUsageLimitsConfig> {
  await connectDB();
  const doc = await AIUsageLimits.findOne({ userId });
  if (!doc) return defaultLimits();
  return {
    sarvam: {
      monthlyTokenLimit: doc.sarvam.monthlyTokenLimit,
      monthlyCostLimitUsd: doc.sarvam.monthlyCostLimitUsd ?? undefined,
    },
    openai: {
      monthlyTokenLimit: doc.openai.monthlyTokenLimit,
      monthlyCostLimitUsd: doc.openai.monthlyCostLimitUsd ?? undefined,
    },
    anthropic: {
      monthlyTokenLimit: doc.anthropic.monthlyTokenLimit,
      monthlyCostLimitUsd: doc.anthropic.monthlyCostLimitUsd ?? undefined,
    },
  };
}

export async function upsertUserUsageLimits(
  userId: UserDocument["_id"],
  input: Partial<AIUsageLimitsConfig>
) {
  await connectDB();
  const current = await getUserUsageLimits(userId);
  const merged: AIUsageLimitsConfig = {
    sarvam: { ...current.sarvam, ...input.sarvam },
    openai: { ...current.openai, ...input.openai },
    anthropic: { ...current.anthropic, ...input.anthropic },
  };
  await AIUsageLimits.findOneAndUpdate(
    { userId },
    {
      sarvam: merged.sarvam,
      openai: merged.openai,
      anthropic: merged.anthropic,
    },
    { upsert: true, new: true }
  );
  return merged;
}

async function aggregateProviderUsage(
  userId: UserDocument["_id"],
  provider: AIProviderId,
  period: string
) {
  const [agg] = await AIUsageLog.aggregate([
    {
      $match: { userId, provider, period },
    },
    {
      $group: {
        _id: null,
        requestCount: { $sum: 1 },
        promptTokens: { $sum: "$promptTokens" },
        completionTokens: { $sum: "$completionTokens" },
        totalTokens: { $sum: "$totalTokens" },
        estimatedCostUsd: { $sum: "$estimatedCostUsd" },
      },
    },
  ]);

  return {
    requestCount: (agg?.requestCount as number) ?? 0,
    promptTokens: (agg?.promptTokens as number) ?? 0,
    completionTokens: (agg?.completionTokens as number) ?? 0,
    totalTokens: (agg?.totalTokens as number) ?? 0,
    estimatedCostUsd: (agg?.estimatedCostUsd as number) ?? 0,
  };
}

function buildProviderSummary(
  provider: AIProviderId,
  period: string,
  usage: Awaited<ReturnType<typeof aggregateProviderUsage>>,
  limits: ProviderUsageSummary["limits"]
): ProviderUsageSummary {
  const tokenLimitPercent =
    limits.monthlyTokenLimit > 0
      ? Math.min(100, (usage.totalTokens / limits.monthlyTokenLimit) * 100)
      : 0;
  const costLimitPercent =
    limits.monthlyCostLimitUsd && limits.monthlyCostLimitUsd > 0
      ? Math.min(
          100,
          (usage.estimatedCostUsd / limits.monthlyCostLimitUsd) * 100
        )
      : 0;

  return {
    provider,
    period,
    ...usage,
    limits,
    tokenLimitPercent,
    costLimitPercent,
    isOverTokenLimit: usage.totalTokens >= limits.monthlyTokenLimit,
    isOverCostLimit:
      limits.monthlyCostLimitUsd != null &&
      usage.estimatedCostUsd >= limits.monthlyCostLimitUsd,
  };
}

export async function getUsageSummary(
  userId: UserDocument["_id"]
): Promise<AIUsageSummary> {
  await connectDB();
  const period = getCurrentUsagePeriod();
  const limits = await getUserUsageLimits(userId);
  const providers: AIProviderId[] = ["sarvam", "openai", "anthropic"];

  const summaries = await Promise.all(
    providers.map(async (provider) => {
      const usage = await aggregateProviderUsage(userId, provider, period);
      return buildProviderSummary(provider, period, usage, limits[provider]);
    })
  );

  const logs = await AIUsageLog.find({ userId, period })
    .sort({ createdAt: -1 })
    .limit(25);

  const recentLogs: AIUsageLogEntry[] = logs.map((log) => ({
    id: log._id.toString(),
    provider: log.provider,
    model: log.model,
    feature: log.feature,
    promptTokens: log.promptTokens,
    completionTokens: log.completionTokens,
    totalTokens: log.totalTokens,
    estimatedCostUsd: log.estimatedCostUsd,
    createdAt: log.createdAt.toISOString(),
  }));

  return {
    period,
    resetsAt: getNextPeriodResetAt(),
    providers: summaries,
    totalTokens: summaries.reduce((s, p) => s + p.totalTokens, 0),
    totalCostUsd: summaries.reduce((s, p) => s + p.estimatedCostUsd, 0),
    recentLogs,
  };
}

export async function assertWithinUsageLimits(
  userId: UserDocument["_id"],
  provider: AIProviderId,
  model: string,
  projectedPromptTokens: number,
  projectedCompletionTokens: number
) {
  await connectDB();
  const period = getCurrentUsagePeriod();
  const limits = await getUserUsageLimits(userId);
  const usage = await aggregateProviderUsage(userId, provider, period);
  const providerLimits = limits[provider];

  const projectedTotal =
    usage.totalTokens + projectedPromptTokens + projectedCompletionTokens;
  const projectedCost =
    usage.estimatedCostUsd +
    estimateCostUsd(
      provider,
      model,
      projectedPromptTokens,
      projectedCompletionTokens
    );

  const overTokens = projectedTotal > providerLimits.monthlyTokenLimit;
  const overCost =
    providerLimits.monthlyCostLimitUsd != null &&
    projectedCost > providerLimits.monthlyCostLimitUsd;

  if (overTokens || overCost) {
    throw new UsageLimitExceededError({
      provider,
      usedTokens: usage.totalTokens,
      limitTokens: providerLimits.monthlyTokenLimit,
      usedCostUsd: usage.estimatedCostUsd,
      limitCostUsd: providerLimits.monthlyCostLimitUsd,
      resetsAt: getNextPeriodResetAt(),
      message: overTokens
        ? `You've reached your ${provider} token limit for this month (${providerLimits.monthlyTokenLimit.toLocaleString()} tokens).`
        : `You've reached your ${provider} cost limit for this month ($${providerLimits.monthlyCostLimitUsd?.toFixed(2)}).`,
    });
  }
}

export async function recordUsage(input: {
  userId: UserDocument["_id"];
  provider: AIProviderId;
  model: string;
  feature: AIUsageFeature;
  promptTokens: number;
  completionTokens: number;
}) {
  await connectDB();
  const totalTokens = input.promptTokens + input.completionTokens;
  const estimatedCostUsd = estimateCostUsd(
    input.provider,
    input.model,
    input.promptTokens,
    input.completionTokens
  );

  await AIUsageLog.create({
    userId: input.userId,
    provider: input.provider,
    model: input.model,
    feature: input.feature,
    promptTokens: input.promptTokens,
    completionTokens: input.completionTokens,
    totalTokens,
    estimatedCostUsd,
    period: getCurrentUsagePeriod(),
  });
}

export async function runTrackedChat(input: {
  userId: UserDocument["_id"];
  provider: AIProvider;
  model: string;
  messages: ChatMessage[];
  options: ChatOptions;
  feature: AIUsageFeature;
}): Promise<string> {
  const promptTokens = sumMessageTokens(input.messages);
  const maxCompletion = input.options.maxTokens ?? 4096;

  await assertWithinUsageLimits(
    input.userId,
    input.provider.id,
    input.model,
    promptTokens,
    maxCompletion
  );

  const text = await collectChat(input.provider, input.messages, input.options);
  if (!text.trim()) {
    throw new Error(
      input.provider.id === "sarvam"
        ? "The AI returned an empty response. If this persists, try Analyze again or switch provider in Settings."
        : "The AI returned an empty response. Please try again."
    );
  }
  const completionTokens = estimateTokens(text);

  await recordUsage({
    userId: input.userId,
    provider: input.provider.id,
    model: input.model,
    feature: input.feature,
    promptTokens,
    completionTokens,
  });

  return text;
}

export function isUsageLimitError(
  error: unknown
): error is UsageLimitExceededError {
  return error instanceof UsageLimitExceededError;
}
