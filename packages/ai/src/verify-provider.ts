import type { AIProviderId, ModelInfo } from "@myapp/shared";
import { AnthropicProvider } from "./providers/anthropic";
import { OpenAIProvider } from "./providers/openai";
import { SarvamProvider } from "./providers/sarvam";

const STATIC_MODELS: Record<AIProviderId, ModelInfo[]> = {
  sarvam: new SarvamProvider().models,
  openai: new OpenAIProvider().models,
  anthropic: new AnthropicProvider().models,
};

const DEFAULT_BASE_URLS: Record<AIProviderId, string> = {
  sarvam: "https://api.sarvam.ai/v1",
  openai: "https://api.openai.com/v1",
  anthropic: "https://api.anthropic.com/v1",
};

function titleCase(id: string): string {
  return id
    .replace(/[-_]/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function isChatModel(provider: AIProviderId, id: string): boolean {
  const lower = id.toLowerCase();
  if (provider === "openai") {
    if (lower.includes("embedding") || lower.includes("whisper")) return false;
    if (lower.includes("dall-e") || lower.includes("tts")) return false;
    if (lower.startsWith("gpt") || lower.startsWith("o1") || lower.startsWith("o3"))
      return true;
    if (lower.startsWith("chatgpt")) return true;
    return false;
  }
  if (provider === "anthropic") {
    return lower.includes("claude");
  }
  if (provider === "sarvam") {
    return lower.includes("sarvam") || lower.includes("saarika");
  }
  return true;
}

async function fetchOpenAIModels(
  apiKey: string,
  baseUrl: string
): Promise<ModelInfo[]> {
  const response = await fetch(`${baseUrl.replace(/\/$/, "")}/models`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  });
  if (!response.ok) {
    const err = await response.text();
    throw new Error(`OpenAI: ${response.status} ${err.slice(0, 200)}`);
  }
  const body = (await response.json()) as {
    data?: Array<{ id: string }>;
  };
  return (body.data ?? [])
    .map((m) => m.id)
    .filter((id) => isChatModel("openai", id))
    .sort()
    .map((id) => ({
      id,
      name: titleCase(id),
      contextWindow: id.includes("128k") ? 128000 : 128000,
    }));
}

async function fetchAnthropicModels(apiKey: string): Promise<ModelInfo[]> {
  const response = await fetch("https://api.anthropic.com/v1/models?limit=100", {
    headers: {
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
  });
  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Anthropic: ${response.status} ${err.slice(0, 200)}`);
  }
  const body = (await response.json()) as {
    data?: Array<{ id: string; display_name?: string }>;
  };
  const models = (body.data ?? [])
    .filter((m) => isChatModel("anthropic", m.id))
    .map((m) => ({
      id: m.id,
      name: m.display_name ?? titleCase(m.id),
      contextWindow: 200000,
    }));
  if (models.length > 0) return models;
  return STATIC_MODELS.anthropic;
}

async function fetchSarvamModels(
  apiKey: string,
  baseUrl: string
): Promise<ModelInfo[]> {
  const root = baseUrl.replace(/\/$/, "");
  const modelsResponse = await fetch(`${root}/models`, {
    headers: { "api-subscription-key": apiKey },
  });

  if (modelsResponse.ok) {
    const body = (await modelsResponse.json()) as {
      data?: Array<{ id: string }>;
      models?: Array<{ id: string; name?: string }>;
    };
    const raw = body.data ?? body.models ?? [];
    if (raw.length > 0) {
      return raw
        .map((m) => {
          const label =
            "name" in m && typeof m.name === "string" ? m.name : undefined;
          return {
            id: m.id,
            name: label || titleCase(m.id),
            contextWindow: m.id.includes("105") ? 128000 : 64000,
          };
        })
        .filter((m) => isChatModel("sarvam", m.id));
    }
  }

  const probe = await fetch(`${root}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "api-subscription-key": apiKey,
    },
    body: JSON.stringify({
      model: "sarvam-30b",
      messages: [{ role: "user", content: "Hi" }],
      max_tokens: 1,
      stream: false,
    }),
  });

  if (!probe.ok) {
    const err = await probe.text();
    throw new Error(`Sarvam: ${probe.status} ${err.slice(0, 200)}`);
  }

  return STATIC_MODELS.sarvam;
}

export async function verifyAIProviderKey(input: {
  provider: AIProviderId;
  apiKey: string;
  baseUrl?: string;
}): Promise<{ valid: true; models: ModelInfo[]; message: string }> {
  const apiKey = input.apiKey.trim();
  if (!apiKey) {
    throw new Error("API key is required to verify");
  }

  const baseUrl =
    input.baseUrl?.trim() || DEFAULT_BASE_URLS[input.provider];

  let models: ModelInfo[];

  switch (input.provider) {
    case "openai":
      models = await fetchOpenAIModels(apiKey, baseUrl);
      break;
    case "anthropic":
      models = await fetchAnthropicModels(apiKey);
      break;
    case "sarvam":
      models = await fetchSarvamModels(apiKey, baseUrl);
      break;
    default:
      throw new Error(`Unknown provider: ${input.provider}`);
  }

  if (models.length === 0) {
    models = STATIC_MODELS[input.provider];
  }

  return {
    valid: true,
    models,
    message: `Key verified — ${models.length} model${models.length === 1 ? "" : "s"} available.`,
  };
}

export function getStaticProviderModels(provider: AIProviderId): ModelInfo[] {
  return STATIC_MODELS[provider];
}
