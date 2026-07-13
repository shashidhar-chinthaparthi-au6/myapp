import { getDefaultProviderAsync, providerRegistry } from "@myapp/ai";
import "@/lib/ai-credentials";
import { AIPreset, DietMealLog, type UserDocument } from "@myapp/db";
import { connectDB } from "@myapp/db";
import type {
  AgentConfig,
  ChatMessage,
  DietAdviceResponse,
  DietMealLog as DietMealLogDto,
  FoodScanResult,
} from "@myapp/shared";
import { getOutputTokenLimit } from "@myapp/shared";
import { tryExtractJsonObject } from "./todo-assistant";
import { runTrackedChat } from "./usage-tracker";
import { resolveChatUserContent } from "./chat-context";
import { loadUserAttachments } from "./chat-attachments";
import type { ChatAttachmentRef } from "@myapp/shared";
import {
  formatDietContextForPrompt,
  loadDietOverview,
  saveDietConversation,
  saveDietPlanSummary,
} from "./diet-context";
import { toDietMealLogResponse } from "./serializers";

const DIET_JSON_SCHEMA = `{
  "type": "advice",
  "message": "string",
  "summary": "string",
  "suggestedFoods": [{
    "name": "string",
    "category": "string",
    "caloriesPerServing": 0,
    "servingSize": "string",
    "unit": "string",
    "proteinG": 0,
    "carbsG": 0,
    "fatG": 0,
    "notes": "string"
  }],
  "dailyPlan": [{
    "mealType": "breakfast|lunch|dinner|snack",
    "name": "string",
    "calories": 0,
    "portion": "string",
    "note": "string"
  }],
  "mealToLog": {
    "name": "string",
    "mealType": "breakfast|lunch|dinner|snack",
    "calories": 0,
    "proteinG": 0,
    "carbsG": 0,
    "fatG": 0,
    "portionDescription": "string",
    "notes": "string"
  }
}`;

const FOOD_SCAN_JSON_SCHEMA = `{
  "name": "string",
  "calories": 0,
  "proteinG": 0,
  "carbsG": 0,
  "fatG": 0,
  "portionDescription": "string",
  "confidence": "low|medium|high"
}`;

function buildDietSystemPrompt(dietContext: string) {
  return `You are a helpful diet and nutrition assistant. Discuss ONLY food, meals, calories, and diet planning.

USER DIET DATA:
${dietContext}

Respond with ONLY valid JSON (no markdown fences, no text before or after):
${DIET_JSON_SCHEMA}

Rules:
- type MUST be "advice" unless you need one clarifying question (then use "message" with empty arrays).
- Discuss only diet — not exercise or unrelated topics.
- Use the user's allowed foods list when planning. Suggest new items in suggestedFoods when they agree to add foods.
- dailyPlan: a practical day plan using foods they can eat; calories should fit their daily target minus what they already ate today.
- When user says what they ate, fill mealToLog with realistic calorie estimate.
- When user agrees on a plan, put a one-line summary in "summary" — it will be saved as their diet plan.
- suggestedFoods: foods to add to their catalog (only when discussing new items to include).
- Be practical. Not medical advice — recommend a dietitian for medical diets.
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

function parseMealType(value: unknown): "breakfast" | "lunch" | "dinner" | "snack" {
  const allowed = ["breakfast", "lunch", "dinner", "snack"] as const;
  return allowed.includes(value as (typeof allowed)[number])
    ? (value as (typeof allowed)[number])
    : "snack";
}

function parseDietResponse(parsed: Record<string, unknown>): DietAdviceResponse {
  const type = parsed.type === "message" ? "message" : "advice";

  const suggestedFoods = Array.isArray(parsed.suggestedFoods)
    ? parsed.suggestedFoods
        .map((row) => {
          if (!row || typeof row !== "object") return null;
          const r = row as Record<string, unknown>;
          if (typeof r.name !== "string" || typeof r.caloriesPerServing !== "number") {
            return null;
          }
          return {
            name: r.name,
            category: typeof r.category === "string" ? r.category : undefined,
            caloriesPerServing: r.caloriesPerServing,
            servingSize:
              typeof r.servingSize === "string" ? r.servingSize : undefined,
            unit: typeof r.unit === "string" ? r.unit : undefined,
            proteinG: typeof r.proteinG === "number" ? r.proteinG : undefined,
            carbsG: typeof r.carbsG === "number" ? r.carbsG : undefined,
            fatG: typeof r.fatG === "number" ? r.fatG : undefined,
            notes: typeof r.notes === "string" ? r.notes : undefined,
          };
        })
        .filter(Boolean) as NonNullable<DietAdviceResponse["suggestedFoods"]>
    : undefined;

  const dailyPlan = Array.isArray(parsed.dailyPlan)
    ? parsed.dailyPlan
        .map((row) => {
          if (!row || typeof row !== "object") return null;
          const r = row as Record<string, unknown>;
          if (typeof r.name !== "string" || typeof r.calories !== "number") {
            return null;
          }
          return {
            mealType: parseMealType(r.mealType),
            name: r.name,
            calories: r.calories,
            portion: typeof r.portion === "string" ? r.portion : undefined,
            note: typeof r.note === "string" ? r.note : undefined,
          };
        })
        .filter(Boolean) as NonNullable<DietAdviceResponse["dailyPlan"]>
    : undefined;

  let mealToLog: DietAdviceResponse["mealToLog"];
  if (parsed.mealToLog && typeof parsed.mealToLog === "object") {
    const m = parsed.mealToLog as Record<string, unknown>;
    if (typeof m.name === "string" && typeof m.calories === "number") {
      mealToLog = {
        name: m.name,
        mealType: parseMealType(m.mealType),
        calories: m.calories,
        proteinG: typeof m.proteinG === "number" ? m.proteinG : undefined,
        carbsG: typeof m.carbsG === "number" ? m.carbsG : undefined,
        fatG: typeof m.fatG === "number" ? m.fatG : undefined,
        portionDescription:
          typeof m.portionDescription === "string"
            ? m.portionDescription
            : undefined,
        notes: typeof m.notes === "string" ? m.notes : undefined,
      };
    }
  }

  return {
    type,
    message: typeof parsed.message === "string" ? parsed.message : "",
    summary: typeof parsed.summary === "string" ? parsed.summary : undefined,
    suggestedFoods,
    dailyPlan,
    mealToLog,
  };
}

export async function runDietAssistant(input: {
  user: UserDocument;
  message: string;
  history?: {
    role: "user" | "assistant";
    content: string;
    attachments?: ChatAttachmentRef[];
  }[];
  attachmentIds?: string[];
}): Promise<DietAdviceResponse> {
  const overview = await loadDietOverview(input.user._id);
  const dietContext = formatDietContextForPrompt(overview);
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
    buildDietSystemPrompt(dietContext);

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
  let result: DietAdviceResponse | null = null;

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
      result = parseDietResponse(parsed as Record<string, unknown>);
      if (result.message) break;
    }

    if (attempt === maxAttempts - 1) {
      result = {
        type: "message",
        message: raw.trim() || "Could not parse diet advice. Please try again.",
      };
      break;
    }

    messages = [
      ...baseMessages,
      { role: "assistant", content: raw.slice(0, 800) },
      {
        role: "user",
        content:
          'Reply with ONLY one valid JSON object. type must be "advice". Include suggestedFoods and dailyPlan when relevant. No markdown fences.',
      },
    ];
  }

  if (!result) {
    throw new Error("Chat failed. Please try again.");
  }

  if (result.summary) {
    await saveDietPlanSummary(input.user._id, result.summary);
  }

  const assistantTurn = {
    role: "assistant" as const,
    content: result.message,
    suggestedFoods: result.suggestedFoods,
    dailyPlan: result.dailyPlan,
  };
  const userTurn = {
    role: "user" as const,
    content: input.message,
  };
  const prior = input.history ?? [];
  await saveDietConversation({
    userId: input.user._id,
    messages: [...prior, userTurn, assistantTurn],
  });

  if (result.mealToLog) {
    await connectDB();
    await DietMealLog.create({
      userId: input.user._id,
      name: result.mealToLog.name,
      mealType: result.mealToLog.mealType,
      calories: result.mealToLog.calories,
      proteinG: result.mealToLog.proteinG,
      carbsG: result.mealToLog.carbsG,
      fatG: result.mealToLog.fatG,
      portionDescription: result.mealToLog.portionDescription ?? "",
      eatenAt: new Date(),
      source: "chat",
      notes: result.mealToLog.notes ?? "",
    });
  }

  return result;
}

export async function scanFoodImage(input: {
  user: UserDocument;
  attachmentId: string;
  mealType?: DietMealLogDto["mealType"];
  eatenAt?: string;
  notes?: string;
}): Promise<FoodScanResult> {
  const docs = await loadUserAttachments(input.user._id.toString(), [
    input.attachmentId,
  ]);
  const doc = docs[0];
  if (!doc?.data || !doc.mimeType.startsWith("image/")) {
    throw new Error("Food photo not found or not an image.");
  }

  const config = await resolveHealthAgentConfig(input.user._id.toString());
  const provider = config
    ? providerRegistry.getProvider(config.provider)
    : await getDefaultProviderAsync();

  const model =
    config?.model ??
    provider.models[0]?.id ??
    (provider.id === "sarvam" ? "sarvam-30b" : "claude-3-5-haiku-latest");

  const imageBase64 = Buffer.from(doc.data).toString("base64");
  const messages: ChatMessage[] = [
    {
      role: "system",
      content: `You estimate calories and macros from food photos. Respond with ONLY valid JSON:
${FOOD_SCAN_JSON_SCHEMA}
Rules:
- Identify the food and estimate portion size visually.
- calories must be a reasonable estimate for the visible portion.
- confidence: high if clear single dish, medium if mixed plate, low if unclear.
- Output one JSON object only.`,
    },
    {
      role: "user",
      content:
        "Estimate calories and macros for this meal photo. Return JSON only.",
      images: [{ mimeType: doc.mimeType, data: imageBase64 }],
    },
  ];

  const raw = await runTrackedChat({
    userId: input.user._id,
    provider,
    model,
    messages,
    options: {
      model,
      temperature: 0.2,
      maxTokens: config?.maxTokens ?? getOutputTokenLimit(model, 2048),
      reasoningEffort: provider.id === "sarvam" ? undefined : config?.reasoningEffort,
      reasoningDisabled: provider.id === "sarvam",
    },
    feature: "health",
  });

  const parsed = tryExtractJsonObject(raw);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Could not analyze food photo. Try a clearer image.");
  }

  const record = parsed as Record<string, unknown>;
  const name = typeof record.name === "string" ? record.name : "Meal";
  const calories =
    typeof record.calories === "number" ? Math.round(record.calories) : 0;
  if (!calories) {
    throw new Error("Could not estimate calories from this photo.");
  }

  const confidence =
    record.confidence === "high" ||
    record.confidence === "medium" ||
    record.confidence === "low"
      ? record.confidence
      : "medium";

  await connectDB();
  const eatenAt = input.eatenAt ? new Date(input.eatenAt) : new Date();
  const saved = await DietMealLog.create({
    userId: input.user._id,
    name,
    mealType: input.mealType ?? "snack",
    calories,
    proteinG: typeof record.proteinG === "number" ? record.proteinG : undefined,
    carbsG: typeof record.carbsG === "number" ? record.carbsG : undefined,
    fatG: typeof record.fatG === "number" ? record.fatG : undefined,
    portionDescription:
      typeof record.portionDescription === "string"
        ? record.portionDescription
        : "",
    eatenAt,
    source: "image_scan",
    attachmentId: input.attachmentId,
    notes: input.notes ?? "",
  });

  const meal = toDietMealLogResponse(saved);

  return {
    meal,
    estimate: {
      name,
      calories,
      proteinG: meal.proteinG,
      carbsG: meal.carbsG,
      fatG: meal.fatG,
      portionDescription: meal.portionDescription,
      confidence,
    },
  };
}
