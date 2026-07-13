import { setAICredentialGetter, verifyAIProviderKey as verifyKey } from "@myapp/ai";
import { getStaticProviderModels } from "@myapp/ai";
import {
  AIProviderConfig,
  AIProviderConfigHistory,
  connectDB,
} from "@myapp/db";
import type { AIProviderId } from "@myapp/shared";
import type {
  AIProviderConfigAction,
  AIProviderConfigSnapshot,
  AIProviderSetting,
} from "@myapp/shared";
import { decryptToken, encryptToken } from "@/lib/tokens";

const PROVIDER_NAMES: Record<AIProviderId, string> = {
  sarvam: "Sarvam AI",
  openai: "OpenAI",
  anthropic: "Anthropic",
};

const DEFAULT_BASE_URLS: Record<AIProviderId, string> = {
  sarvam: "https://api.sarvam.ai/v1",
  openai: "https://api.openai.com/v1",
  anthropic: "https://api.anthropic.com/v1",
};

function modelsFromDoc(
  provider: AIProviderId,
  doc?: {
    availableModels?: Array<{
      id: string;
      name: string;
      contextWindow?: number;
    }>;
  } | null
): AIProviderSetting["models"] {
  if (doc?.availableModels && doc.availableModels.length > 0) {
    return doc.availableModels.map((m) => ({
      id: m.id,
      name: m.name,
      contextWindow: m.contextWindow ?? 128000,
    }));
  }
  return getStaticProviderModels(provider);
}

function apiKeyHint(key: string): string {
  if (key.length <= 4) return "****";
  return `••••${key.slice(-4)}`;
}

function toSnapshot(input: {
  enabled: boolean;
  apiKey?: string;
  baseUrl?: string;
  maxOutputTokens?: number;
  notes?: string;
}): AIProviderConfigSnapshot {
  return {
    enabled: input.enabled,
    hasApiKey: Boolean(input.apiKey),
    apiKeyHint: input.apiKey ? apiKeyHint(input.apiKey) : "",
    baseUrl: input.baseUrl ?? "",
    maxOutputTokens: input.maxOutputTokens,
    notes: input.notes ?? "",
  };
}

async function writeHistory(input: {
  provider: AIProviderId;
  action: AIProviderConfigAction;
  summary: string;
  changedBy: string;
  snapshot: AIProviderConfigSnapshot;
  previousSnapshot?: AIProviderConfigSnapshot;
}) {
  await AIProviderConfigHistory.create({
    provider: input.provider,
    action: input.action,
    summary: input.summary,
    changedBy: input.changedBy,
    snapshot: input.snapshot,
    previousSnapshot: input.previousSnapshot,
  });
}

export async function resolveAIProviderCredentials(
  provider: AIProviderId
): Promise<{
  apiKey: string;
  baseUrl?: string;
  maxOutputTokens?: number;
} | null> {
  await connectDB();
  const doc = await AIProviderConfig.findOne({
    provider,
    enabled: true,
  }).select("+encryptedApiKey");

  if (!doc?.encryptedApiKey) return null;

  return {
    apiKey: decryptToken(doc.encryptedApiKey),
    baseUrl: doc.baseUrl || DEFAULT_BASE_URLS[provider],
    maxOutputTokens: doc.maxOutputTokens ?? undefined,
  };
}

setAICredentialGetter(resolveAIProviderCredentials);

export async function listAIProviderSettings(): Promise<AIProviderSetting[]> {
  await connectDB();
  const configs = await AIProviderConfig.find().select("+encryptedApiKey");
  const byProvider = new Map(configs.map((c) => [c.provider, c]));

  return (["sarvam", "openai", "anthropic"] as AIProviderId[]).map(
    (provider) => {
      const doc = byProvider.get(provider);
      const hasApiKey = Boolean(doc?.encryptedApiKey);
      const enabled = doc?.enabled ?? false;
      return {
        provider,
        name: PROVIDER_NAMES[provider],
        configured: hasApiKey && enabled,
        enabled,
        hasApiKey,
        apiKeyHint: doc?.encryptedApiKey
          ? apiKeyHint(decryptToken(doc.encryptedApiKey))
          : "",
        baseUrl: doc?.baseUrl || DEFAULT_BASE_URLS[provider],
        defaultBaseUrl: DEFAULT_BASE_URLS[provider],
        maxOutputTokens: doc?.maxOutputTokens ?? undefined,
        notes: doc?.notes ?? "",
        models: modelsFromDoc(provider, doc),
        lastVerifiedAt: doc?.lastVerifiedAt?.toISOString(),
        verificationMessage: doc?.verificationMessage ?? undefined,
        updatedAt: doc?.updatedAt?.toISOString(),
      };
    }
  );
}

export async function upsertAIProviderSetting(input: {
  provider: AIProviderId;
  apiKey?: string;
  baseUrl?: string;
  maxOutputTokens?: number;
  enabled?: boolean;
  notes?: string;
  changedBy: string;
}) {
  await connectDB();

  const existing = await AIProviderConfig.findOne({
    provider: input.provider,
  }).select("+encryptedApiKey");

  const previousSnapshot = existing
    ? toSnapshot({
        enabled: existing.enabled,
        apiKey: existing.encryptedApiKey
          ? decryptToken(existing.encryptedApiKey)
          : undefined,
        baseUrl: existing.baseUrl,
        maxOutputTokens: existing.maxOutputTokens ?? undefined,
        notes: existing.notes,
      })
    : undefined;

  let encryptedApiKey = existing?.encryptedApiKey;
  let keyChanged = false;

  if (input.apiKey) {
    encryptedApiKey = encryptToken(input.apiKey);
    keyChanged = Boolean(existing?.encryptedApiKey);
  }

  if (!encryptedApiKey) {
    throw new Error("API key is required");
  }

  const enabled = input.enabled ?? existing?.enabled ?? true;
  const baseUrl = input.baseUrl ?? existing?.baseUrl ?? "";
  const notes = input.notes ?? existing?.notes ?? "";
  const maxOutputTokens =
    input.maxOutputTokens ?? existing?.maxOutputTokens ?? undefined;

  const doc = await AIProviderConfig.findOneAndUpdate(
    { provider: input.provider },
    {
      $set: {
        encryptedApiKey,
        baseUrl,
        maxOutputTokens,
        enabled,
        notes,
        updatedBy: input.changedBy,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  const newApiKey = decryptToken(encryptedApiKey);
  try {
    const verified = await verifyKey({
      provider: input.provider,
      apiKey: newApiKey,
      baseUrl: baseUrl || DEFAULT_BASE_URLS[input.provider],
    });
    await AIProviderConfig.findOneAndUpdate(
      { provider: input.provider },
      {
        $set: {
          availableModels: verified.models,
          lastVerifiedAt: new Date(),
          verificationMessage: verified.message,
        },
      }
    );
  } catch {
    // Save succeeds even if live verify fails; user can retry Verify
  }

  const snapshot = toSnapshot({
    enabled,
    apiKey: newApiKey,
    baseUrl,
    maxOutputTokens,
    notes,
  });

  const action: AIProviderConfigAction = !existing
    ? "created"
    : keyChanged
      ? "key_changed"
      : previousSnapshot?.enabled !== enabled
        ? enabled
          ? "enabled"
          : "disabled"
        : "updated";

  const summary = !existing
    ? `Created ${PROVIDER_NAMES[input.provider]} configuration`
    : keyChanged
      ? `Rotated API key for ${PROVIDER_NAMES[input.provider]}`
      : action === "enabled"
        ? `Enabled ${PROVIDER_NAMES[input.provider]}`
        : action === "disabled"
          ? `Disabled ${PROVIDER_NAMES[input.provider]}`
          : `Updated ${PROVIDER_NAMES[input.provider]} settings`;

  await writeHistory({
    provider: input.provider,
    action,
    summary,
    changedBy: input.changedBy,
    snapshot,
    previousSnapshot,
  });

  return doc;
}

export async function verifyAIProviderSetting(input: {
  provider: AIProviderId;
  apiKey?: string;
  baseUrl?: string;
  useStoredKey?: boolean;
  changedBy?: string;
  persist?: boolean;
}) {
  await connectDB();

  let apiKey = input.apiKey?.trim();
  let baseUrl = input.baseUrl?.trim();

  if (input.useStoredKey || !apiKey) {
    const existing = await AIProviderConfig.findOne({
      provider: input.provider,
    }).select("+encryptedApiKey");
    if (!existing?.encryptedApiKey) {
      throw new Error("No stored API key — enter a key to verify");
    }
    apiKey = decryptToken(existing.encryptedApiKey);
    baseUrl = baseUrl || existing.baseUrl || DEFAULT_BASE_URLS[input.provider];
  }

  if (!apiKey) {
    throw new Error("API key is required to verify");
  }

  const result = await verifyKey({
    provider: input.provider,
    apiKey,
    baseUrl: baseUrl || DEFAULT_BASE_URLS[input.provider],
  });

  const verifiedAt = new Date();

  if (input.persist !== false && input.changedBy) {
    const existing = await AIProviderConfig.findOne({
      provider: input.provider,
    }).select("+encryptedApiKey");

    if (existing) {
      await AIProviderConfig.findOneAndUpdate(
        { provider: input.provider },
        {
          $set: {
            availableModels: result.models,
            lastVerifiedAt: verifiedAt,
            verificationMessage: result.message,
            updatedBy: input.changedBy,
          },
        }
      );

      await writeHistory({
        provider: input.provider,
        action: "verified",
        summary: `Verified ${PROVIDER_NAMES[input.provider]} key — ${result.models.length} models`,
        changedBy: input.changedBy,
        snapshot: toSnapshot({
          enabled: existing.enabled,
          apiKey: existing.encryptedApiKey
            ? decryptToken(existing.encryptedApiKey)
            : apiKey,
          baseUrl: baseUrl || existing.baseUrl,
          maxOutputTokens: existing.maxOutputTokens ?? undefined,
          notes: existing.notes,
        }),
      });
    }
  }

  return {
    valid: true as const,
    provider: input.provider,
    message: result.message,
    models: result.models,
    verifiedAt: verifiedAt.toISOString(),
  };
}

export async function deleteAIProviderSetting(input: {
  provider: AIProviderId;
  changedBy: string;
}) {
  await connectDB();

  const existing = await AIProviderConfig.findOne({
    provider: input.provider,
  }).select("+encryptedApiKey");

  if (!existing) {
    throw new Error("Provider configuration not found");
  }

  const previousSnapshot = toSnapshot({
    enabled: existing.enabled,
    apiKey: existing.encryptedApiKey
      ? decryptToken(existing.encryptedApiKey)
      : undefined,
    baseUrl: existing.baseUrl,
    maxOutputTokens: existing.maxOutputTokens ?? undefined,
    notes: existing.notes,
  });

  await AIProviderConfig.deleteOne({ provider: input.provider });

  await writeHistory({
    provider: input.provider,
    action: "deleted",
    summary: `Deleted ${PROVIDER_NAMES[input.provider]} configuration and API key`,
    changedBy: input.changedBy,
    snapshot: toSnapshot({ enabled: false }),
    previousSnapshot,
  });
}

export async function listAIProviderHistory(provider?: AIProviderId) {
  await connectDB();
  const filter = provider ? { provider } : {};
  const logs = await AIProviderConfigHistory.find(filter)
    .sort({ createdAt: -1 })
    .limit(100)
    .populate("changedBy", "name email");

  return logs.map((log) => ({
    id: log._id.toString(),
    provider: log.provider,
    action: log.action,
    summary: log.summary,
    changedByName:
      (log.changedBy as { name?: string; email?: string } | null)?.name ??
      (log.changedBy as { email?: string } | null)?.email ??
      "Unknown",
    snapshot: log.snapshot,
    previousSnapshot: log.previousSnapshot ?? undefined,
    createdAt: log.createdAt.toISOString(),
  }));
}
