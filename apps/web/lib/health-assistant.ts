import { getDefaultProviderAsync, providerRegistry } from "@myapp/ai";
import "@/lib/ai-credentials";
import { AIPreset, type UserDocument } from "@myapp/db";
import { connectDB } from "@myapp/db";
import type {
  AgentConfig,
  ChatMessage,
  HealthAdviceResponse,
} from "@myapp/shared";
import { getOutputTokenLimit } from "@myapp/shared";
import { tryExtractJsonObject } from "./todo-assistant";
import { runTrackedChat } from "./usage-tracker";
import { resolveChatUserContent } from "./chat-context";
import type { ChatAttachmentRef } from "@myapp/shared";
import {
  formatHealthContextForPrompt,
  loadHealthContext,
} from "./health-context";

const ADVICE_JSON_SCHEMA = `{
  "type": "advice",
  "message": "string",
  "summary": "string",
  "priorities": ["string"],
  "actionItems": ["string"],
  "tips": ["string"],
  "carePlan": [{ "category": "string", "action": "string", "frequency": "string", "note": "string" }]
}`;

const ANALYSIS_JSON_SCHEMA = `{
  "type": "analysis",
  "message": "string",
  "summary": "string",
  "wellnessScore": 75,
  "missingItems": ["string"],
  "gaps": ["string"],
  "priorities": ["string"],
  "carePlan": [{ "category": "string", "action": "string", "frequency": "string", "note": "string" }],
  "preventivePlan": ["string"],
  "actionItems": ["string"],
  "tips": ["string"]
}`;

export const HEALTH_ANALYSIS_PARSE_ERROR =
  "Analysis completed but the response could not be parsed.";

function buildHealthSystemPrompt(healthContext: string) {
  return `You are a helpful personal health assistant. Use the user's actual health data below.

USER HEALTH DATA:
${healthContext}

Respond with ONLY valid JSON (no markdown fences, no text before or after):
${ADVICE_JSON_SCHEMA}

Rules:
- Be practical, empathetic, and non-judgmental. This is not a substitute for professional medical advice — recommend seeing a doctor for diagnosis or emergencies.
- Reply directly — do not call yourself a coach or introduce your role in "message".
- Use "advice" for guidance; include summary, priorities, actionItems, and tips when relevant.
- Use "message" only for clarifying questions when critical data is missing.
- Reference their actual medications, conditions, and vitals when giving advice.
- carePlan: weekly habits, medication reminders, lifestyle actions when appropriate.
- Keep each array item concise. Max 5 carePlan items.
- Do not invent medical conditions or medications not in the context.
- Output exactly one JSON object. No trailing commas. Use double quotes only.`;
}

function buildHealthAnalysisPrompt(healthContext: string) {
  return `You are a helpful personal health assistant. Perform a comprehensive wellness review.

USER HEALTH DATA:
${healthContext}

Respond with ONLY valid JSON (no markdown fences, no text before or after):
${ANALYSIS_JSON_SCHEMA}

Rules:
- type MUST be "analysis".
- wellnessScore: 0-100 based on completeness of care, medication adherence signals, preventive gaps, and vitals trends.
- missingItems: data they should track (e.g. no primary care, missing allergy list).
- gaps: care gaps (overdue screening, no insurance on file, med interaction risks to discuss with doctor).
- carePlan: realistic weekly actions using their actual data.
- preventivePlan: screenings or checkups to consider with a doctor.
- Max 3 items per array except carePlan (max 5).
- Not medical diagnosis — frame as wellness planning and questions to ask their doctor.
- Output exactly one JSON object. No trailing commas. Use double quotes only.`;
}

async function resolveHealthAgentConfig(
  userId: string
): Promise<AgentConfig | null> {
  await connectDB();
  const preset =
    (await AIPreset.findOne({
      userId,
      category: "health",
      isDefault: true,
    })) ??
    (await AIPreset.findOne({ userId, category: "health" }).sort({
      createdAt: -1,
    }));
  if (!preset) return null;
  return {
    id: preset._id.toString(),
    name: preset.name,
    provider: preset.provider,
    model: preset.model,
    temperature: preset.temperature,
    maxTokens: preset.maxTokens ?? undefined,
    reasoningEffort: preset.reasoningEffort ?? undefined,
    category: preset.category ?? "health",
    systemPrompt: preset.systemPrompt ?? undefined,
    isDefault: preset.isDefault,
    createdAt: preset.createdAt.toISOString(),
    updatedAt: preset.updatedAt.toISOString(),
  };
}

function parseHealthResponse(parsed: Record<string, unknown>): HealthAdviceResponse {
  const type =
    parsed.type === "analysis" || parsed.type === "advice" || parsed.type === "message"
      ? parsed.type
      : "message";

  return {
    type,
    message: typeof parsed.message === "string" ? parsed.message : "",
    summary: typeof parsed.summary === "string" ? parsed.summary : undefined,
    wellnessScore:
      typeof parsed.wellnessScore === "number" ? parsed.wellnessScore : undefined,
    missingItems: Array.isArray(parsed.missingItems)
      ? parsed.missingItems.filter((item) => typeof item === "string")
      : undefined,
    gaps: Array.isArray(parsed.gaps)
      ? parsed.gaps.filter((item) => typeof item === "string")
      : undefined,
    priorities: Array.isArray(parsed.priorities)
      ? parsed.priorities.filter((item) => typeof item === "string")
      : undefined,
    carePlan: Array.isArray(parsed.carePlan)
      ? parsed.carePlan
          .map((row) => {
            if (!row || typeof row !== "object") return null;
            const record = row as Record<string, unknown>;
            if (typeof record.category !== "string" || typeof record.action !== "string") {
              return null;
            }
            return {
              category: record.category,
              action: record.action,
              frequency:
                typeof record.frequency === "string" ? record.frequency : undefined,
              note: typeof record.note === "string" ? record.note : undefined,
            };
          })
          .filter(Boolean) as HealthAdviceResponse["carePlan"]
      : undefined,
    preventivePlan: Array.isArray(parsed.preventivePlan)
      ? parsed.preventivePlan.filter((item) => typeof item === "string")
      : undefined,
    actionItems: Array.isArray(parsed.actionItems)
      ? parsed.actionItems.filter((item) => typeof item === "string")
      : undefined,
    tips: Array.isArray(parsed.tips)
      ? parsed.tips.filter((item) => typeof item === "string")
      : undefined,
  };
}

function parseHealthAiRaw(raw: string): HealthAdviceResponse {
  const parsed = tryExtractJsonObject(raw);
  if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
    return parseHealthResponse(parsed as Record<string, unknown>);
  }
  return {
    type: "message",
    message: raw.trim() || HEALTH_ANALYSIS_PARSE_ERROR,
  };
}

export async function runHealthAssistant(input: {
  user: UserDocument;
  message: string;
  history?: {
    role: "user" | "assistant";
    content: string;
    attachments?: ChatAttachmentRef[];
  }[];
  attachmentIds?: string[];
}): Promise<HealthAdviceResponse> {
  const context = await loadHealthContext(input.user._id);
  const healthContext = formatHealthContextForPrompt(context);
  const config = await resolveHealthAgentConfig(input.user._id.toString());
  const provider = config
    ? providerRegistry.getProvider(config.provider)
    : await getDefaultProviderAsync();

  const model =
    config?.model ??
    provider.models[0]?.id ??
    (provider.id === "sarvam" ? "sarvam-30b" : "claude-3-5-haiku-latest");

  const { userContent, userImages, historyMessages } =
    await resolveChatUserContent({
      userId: input.user._id.toString(),
      message: input.message,
      attachmentIds: input.attachmentIds,
      history: input.history,
    });

  const systemContent =
    (config?.systemPrompt ? `${config.systemPrompt}\n\n` : "") +
    buildHealthSystemPrompt(healthContext);

  const baseMessages: ChatMessage[] = [
    { role: "system", content: systemContent },
    ...historyMessages,
    {
      role: "user",
      content: userContent,
      images: userImages.length ? userImages : undefined,
    },
  ];

  let messages = [...baseMessages];
  const maxAttempts = 3;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const raw = await runTrackedChat({
      userId: input.user._id,
      provider,
      model,
      messages,
      options: {
        model,
        temperature:
          attempt === 0 ? (config?.temperature ?? 0.4) : attempt === 1 ? 0.2 : 0.1,
        maxTokens: config?.maxTokens ?? getOutputTokenLimit(model, 4096),
        reasoningEffort: provider.id === "sarvam" ? undefined : config?.reasoningEffort,
        reasoningDisabled: provider.id === "sarvam",
      },
      feature: "health",
    });

    const parsed = tryExtractJsonObject(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const result = parseHealthResponse(parsed as Record<string, unknown>);
      if (result.type === "advice" || result.type === "analysis" || result.message) {
        return result;
      }
    }

    if (attempt === maxAttempts - 1) {
      return parseHealthAiRaw(raw);
    }

    messages = [
      ...baseMessages,
      { role: "assistant", content: raw.slice(0, 800) },
      {
        role: "user",
        content:
          'Reply with ONLY one valid JSON object. Use type "advice". No markdown fences.',
      },
    ];
  }

  throw new Error("Chat failed. Please try again.");
}

export async function runHealthAnalysis(input: {
  user: UserDocument;
}): Promise<HealthAdviceResponse> {
  const context = await loadHealthContext(input.user._id);
  const healthContext = formatHealthContextForPrompt(context);
  const config = await resolveHealthAgentConfig(input.user._id.toString());
  const provider = config
    ? providerRegistry.getProvider(config.provider)
    : await getDefaultProviderAsync();

  const model =
    config?.model ??
    provider.models[0]?.id ??
    (provider.id === "sarvam" ? "sarvam-30b" : "claude-3-5-haiku-latest");

  const maxTokens = config?.maxTokens ?? getOutputTokenLimit(model, 8192);

  const baseMessages: ChatMessage[] = [
    {
      role: "system",
      content:
        (config?.systemPrompt ? `${config.systemPrompt}\n\n` : "") +
        buildHealthAnalysisPrompt(healthContext),
    },
    {
      role: "user",
      content:
        "Review my health profile. Identify missing data, care gaps, preventive screenings to discuss with my doctor, and a realistic weekly care plan.",
    },
  ];

  let messages = [...baseMessages];
  const maxAttempts = 3;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const raw = await runTrackedChat({
      userId: input.user._id,
      provider,
      model,
      messages,
      options: {
        model,
        temperature:
          attempt === 0 ? (config?.temperature ?? 0.3) : attempt === 1 ? 0.2 : 0.1,
        maxTokens,
        reasoningEffort: provider.id === "sarvam" ? undefined : config?.reasoningEffort,
        reasoningDisabled: provider.id === "sarvam",
      },
      feature: "health",
    });

    const parsed = tryExtractJsonObject(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const result = parseHealthResponse(parsed as Record<string, unknown>);
      if (result.type === "analysis" || result.type === "advice") {
        return result;
      }
    }

    if (attempt === maxAttempts - 1) {
      const fallback = parseHealthAiRaw(raw);
      throw new Error(
        fallback.message.includes(HEALTH_ANALYSIS_PARSE_ERROR)
          ? HEALTH_ANALYSIS_PARSE_ERROR
          : fallback.message || "Could not complete health analysis."
      );
    }

    messages = [
      ...baseMessages,
      { role: "assistant", content: raw.slice(0, 800) },
      {
        role: "user",
        content:
          'Reply with ONLY one valid JSON object matching the schema. type must be "analysis". No markdown fences.',
      },
    ];
  }

  throw new Error("Could not complete health analysis.");
}
