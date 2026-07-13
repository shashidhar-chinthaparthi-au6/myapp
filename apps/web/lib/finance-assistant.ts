import { getDefaultProviderAsync, providerRegistry } from "@myapp/ai";
import "@/lib/ai-credentials";
import { AIPreset, type UserDocument } from "@myapp/db";
import { connectDB } from "@myapp/db";
import type {
  AgentConfig,
  ChatMessage,
  FinanceAdviceResponse,
  FinanceChatTurn,
  FinanceGoalCategory,
  FinanceSuggestedGoal,
} from "@myapp/shared";
import { getOutputTokenLimit } from "@myapp/shared";
import { tryExtractJsonObject } from "./todo-assistant";
import { runTrackedChat } from "./usage-tracker";
import { resolveChatUserContent } from "./chat-context";
import type { ChatAttachmentRef } from "@myapp/shared";
import {
  formatFinanceContextForPrompt,
  loadFinanceContext,
  loadFinanceConversationMessages,
  loadFinanceGoals,
  loadFinanceReportFullContext,
  formatConversationForPrompt,
  getLatestChatMonthlyPlan,
  enrichMonthlyPlanWithPercentages,
  formatMonthlyPlanForPrompt,
  saveFinanceConversation,
} from "./finance-context";
import { FinanceAnalysisReport as FinanceAnalysisReportModel } from "@myapp/db";

const ADVICE_JSON_SCHEMA = `{
  "type": "advice",
  "message": "string",
  "summary": "string",
  "priorities": ["string"],
  "actionItems": ["string"],
  "tips": ["string"],
  "monthlyPlan": [{ "category": "string", "amount": 0, "percentage": 0, "note": "string" }],
  "suggestedGoals": [{
    "title": "string",
    "description": "string",
    "category": "savings|debt_payoff|investment|purchase|emergency_fund|travel|retirement|other",
    "targetAmount": 0,
    "deadline": "YYYY-MM-DD"
  }]
}`;

function buildFinanceSystemPrompt(
  financeContext: string,
  options?: { reportContext?: string; discussingGoals?: boolean }
) {
  const reportSection = options?.reportContext
    ? `\n\nRECENT ANALYSIS REPORT (discuss this with the user):\n${options.reportContext}`
    : "";

  const reportChatRules = options?.discussingGoals
    ? `\n\nREPORT FOLLOW-UP RULES (critical):
- The user is refining the analysis report via chat. Use their actual numbers from USER FINANCES only.
- For car/home/gold loans: list EACH bank EMI separately from the Bank EMIs section. If multiple car loans exist, include each by name and sum them when stating "total car EMIs". Never invent or reuse a single EMI amount.
- Treat user-stated constraints as mandatory (e.g. "car EMIs are non-negotiable", "extra personal loan payoff", "clear gold loan first").
- When the user asks for a monthly plan, budget, allocation, or table: set type to "advice" and fill monthlyPlan with 5-10 rows. Put fixed mandatory items first (all car EMIs as separate rows or one "Car EMIs (total)" row with correct sum, rent, must-pay, gold EMI, etc.), then debt payoff, savings, buffer.
- monthlyPlan amounts must sum to ≤ monthly salary. Use their currency. Include percentage of salary when helpful.
- Keep message to 1-2 sentences intro; do NOT put the table in message — use monthlyPlan array only.
- If they ask "table format", still respond with JSON only; the app renders monthlyPlan as a table.`
    : "";

  const goalSection = options?.discussingGoals
    ? `\n\nHelp clarify financial goals and include 1-3 suggestedGoals with realistic targetAmount and deadline when appropriate.`
    : `\n\nWhen the user describes what they want to achieve financially, include 1-3 suggestedGoals with realistic targetAmount and deadline based on their income.`;

  return `You are a helpful personal finance assistant. Use the user's actual numbers below.

USER FINANCES:
${financeContext}${reportSection}${reportChatRules}${goalSection}

Respond with ONLY valid JSON (no markdown fences, no text before or after):
${ADVICE_JSON_SCHEMA}

Rules:
- Be practical, empathetic, and non-judgmental. Never shame the user.
- Reply directly — do not call yourself a coach or introduce your role in "message".
- Use "advice" when giving financial guidance; include summary, priorities, actionItems, and tips arrays when relevant.
- Use "message" only for clarifying questions when critical data is missing (e.g. no salary and no items).
- Prioritize high-interest debt payoff, emergency fund, and sustainable investing based on their data.
- Reference their currency and actual amounts when giving advice.
- Keep each array item concise (one sentence). Provide 2-5 items per array when type is "advice".
- suggestedGoals: include when discussing goals or when user shares what they want; omit or use empty array otherwise.
- Do not invent numbers not in the context. If data is sparse, say what to track first.
- When the user attaches documents (statements, spreadsheets, notes), analyze them and reference specific details in your advice.
- Output exactly one JSON object. No trailing commas. Use double quotes only.`;
}

async function resolveFinanceAgentConfig(
  userId: string
): Promise<AgentConfig | null> {
  await connectDB();
  const preset =
    (await AIPreset.findOne({
      userId,
      category: "finances",
      isDefault: true,
    })) ??
    (await AIPreset.findOne({ userId, category: "finances" }).sort({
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
    category: preset.category ?? "finances",
    systemPrompt: preset.systemPrompt ?? undefined,
    isDefault: preset.isDefault,
    createdAt: preset.createdAt.toISOString(),
    updatedAt: preset.updatedAt.toISOString(),
  };
}

const ANALYSIS_JSON_SCHEMA = `{
  "type": "analysis",
  "message": "string",
  "summary": "string",
  "healthScore": 75,
  "missingItems": ["string"],
  "gaps": ["string"],
  "priorities": ["string"],
  "monthlyPlan": [{ "category": "string", "amount": 0, "percentage": 0, "note": "string" }],
  "savingsPlan": ["string"],
  "tripPlans": [{ "destination": "string", "timeframe": "string", "estimatedBudget": 0, "note": "string" }],
  "lifePlanning": ["string"],
  "actionItems": ["string"],
  "tips": ["string"]
}`;

const COMPACT_ANALYSIS_JSON_SCHEMA = `{
  "type": "analysis",
  "message": "string",
  "summary": "string",
  "healthScore": 75,
  "missingItems": ["string"],
  "gaps": ["string"],
  "priorities": ["string"],
  "monthlyPlan": [{ "category": "string", "amount": 0, "note": "string" }],
  "savingsPlan": ["string"],
  "actionItems": ["string"],
  "tips": ["string"]
}`;

export const FINANCE_ANALYSIS_PARSE_ERROR =
  "Analysis completed but the response could not be parsed. Please try again.";

function buildFinanceAnalysisPrompt(
  financeContext: string,
  options?: { compact?: boolean }
) {
  const schema = options?.compact
    ? COMPACT_ANALYSIS_JSON_SCHEMA
    : ANALYSIS_JSON_SCHEMA;

  const extraRules = options?.compact
    ? `- Omit tripPlans and lifePlanning entirely.
- Max 3 items per array. Max 5 monthlyPlan categories.`
    : `- tripPlans: up to 2 domestic trip ideas with destination, timeframe, estimatedBudget, note.
- lifePlanning: up to 3 brief life-quality insights.
- Max 3 items per array field. Max 5 monthlyPlan categories.`;

  return `You are an expert personal finance assistant. Perform a COMPREHENSIVE analysis of the user's finances.

USER FINANCES:
${financeContext}

Respond with ONLY valid JSON (no markdown fences, no text before or after):
${schema}

Rules:
- type MUST be "analysis" unless salary AND all items are completely empty — then use "message" to ask them to add data first.
- Compare their tracked items against a complete financial profile. Flag missingItems for things they should track but haven't (e.g. emergency fund, health insurance, life insurance, credit card, tax-saving investments, EPF/NPS, FD, mutual fund SIP, home loan, vehicle loan, monthly expenses buffer).
- gaps: specific risks or holes (e.g. no emergency fund, high debt-to-income, no insurance, all eggs in one basket).
- monthlyPlan: realistic monthly budget breakdown using their actual salary minus debt EMIs. Amounts must sum to ≤ monthly salary. Use their currency.
- savingsPlan: 2-3 concrete savings goals with amounts and timelines based on their income.
${extraRules}
- healthScore: integer 0-100 based on debt ratio, savings rate, insurance coverage, investment diversification, emergency fund.
- Reference actual numbers from their data. Do not invent amounts for items they haven't listed — instead list them in missingItems.
- Keep every string concise (one sentence).
- Be empathetic, practical, and non-judgmental. Use Indian context if currency is INR.
- Output exactly one JSON object. No trailing commas. Use double quotes only.`;
}

function looksLikeAnalysisPayload(parsed: Record<string, unknown>): boolean {
  return (
    typeof parsed.healthScore === "number" ||
    typeof parsed.healthScore === "string" ||
    Array.isArray(parsed.monthlyPlan) ||
    Array.isArray(parsed.missingItems) ||
    Array.isArray(parsed.gaps)
  );
}

function looksLikeAdvicePayload(parsed: Record<string, unknown>): boolean {
  return (
    Array.isArray(parsed.priorities) ||
    Array.isArray(parsed.actionItems) ||
    Array.isArray(parsed.tips) ||
    Array.isArray(parsed.suggestedGoals) ||
    Array.isArray(parsed.monthlyPlan) ||
    typeof parsed.summary === "string"
  );
}

function normalizeResponseType(
  parsed: Record<string, unknown>
): "analysis" | "advice" | "message" {
  const rawType =
    typeof parsed.type === "string" ? parsed.type.trim().toLowerCase() : "";
  if (rawType === "analysis" || rawType === "advice") return rawType;
  if (looksLikeAnalysisPayload(parsed)) return "analysis";
  if (looksLikeAdvicePayload(parsed)) return "advice";
  return "message";
}

function parseMonthlyPlan(value: unknown) {
  if (!Array.isArray(value)) return undefined;
  return value
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const o = item as Record<string, unknown>;
      const amount =
        typeof o.amount === "number"
          ? o.amount
          : typeof o.amount === "string"
            ? Number(o.amount.replace(/,/g, ""))
            : NaN;
      if (typeof o.category !== "string" || Number.isNaN(amount)) return null;
      return {
        category: o.category,
        amount,
        percentage:
          typeof o.percentage === "number"
            ? o.percentage
            : typeof o.percentage === "string"
              ? Number(o.percentage)
              : undefined,
        note: typeof o.note === "string" ? o.note : undefined,
      };
    })
    .filter(Boolean) as FinanceAdviceResponse["monthlyPlan"];
}

function parseTripPlans(value: unknown) {
  if (!Array.isArray(value)) return undefined;
  return value
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const o = item as Record<string, unknown>;
      const estimatedBudget =
        typeof o.estimatedBudget === "number"
          ? o.estimatedBudget
          : typeof o.estimatedBudget === "string"
            ? Number(o.estimatedBudget.replace(/,/g, ""))
            : NaN;
      if (
        typeof o.destination !== "string" ||
        typeof o.timeframe !== "string" ||
        Number.isNaN(estimatedBudget)
      ) {
        return null;
      }
      return {
        destination: o.destination,
        timeframe: o.timeframe,
        estimatedBudget,
        note: typeof o.note === "string" ? o.note : undefined,
      };
    })
    .filter(Boolean) as FinanceAdviceResponse["tripPlans"];
}

function parseFinanceAiRaw(raw: string): FinanceAdviceResponse {
  const parsed = tryExtractJsonObject(raw);
  if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
    return parseAdviceResponse(parsed as Record<string, unknown>);
  }

  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1]?.trim();
  if (fenced) {
    const fromFence = tryExtractJsonObject(fenced);
    if (fromFence && typeof fromFence === "object" && !Array.isArray(fromFence)) {
      return parseAdviceResponse(fromFence as Record<string, unknown>);
    }
  }

  const prose = raw
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 4000);

  return {
    type: "message",
    message: prose || FINANCE_ANALYSIS_PARSE_ERROR,
  };
}

function parseSuggestedGoals(value: unknown) {
  if (!Array.isArray(value)) return undefined;
  const categories = new Set<FinanceGoalCategory>([
    "savings",
    "debt_payoff",
    "investment",
    "purchase",
    "emergency_fund",
    "travel",
    "retirement",
    "other",
  ]);

  return value
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const o = item as Record<string, unknown>;
      if (typeof o.title !== "string" || !o.title.trim()) return null;
      const targetAmount =
        typeof o.targetAmount === "number"
          ? o.targetAmount
          : typeof o.targetAmount === "string"
            ? Number(o.targetAmount.replace(/,/g, ""))
            : undefined;
      const category =
        typeof o.category === "string" && categories.has(o.category as FinanceGoalCategory)
          ? (o.category as FinanceGoalCategory)
          : "other";
      return {
        title: o.title.trim(),
        description: typeof o.description === "string" ? o.description : undefined,
        category,
        targetAmount:
          targetAmount != null && !Number.isNaN(targetAmount)
            ? targetAmount
            : undefined,
        deadline: typeof o.deadline === "string" ? o.deadline : undefined,
      } satisfies FinanceSuggestedGoal;
    })
    .filter(Boolean) as FinanceSuggestedGoal[];
}

function parseAdviceResponse(parsed: Record<string, unknown>): FinanceAdviceResponse {
  const message =
    typeof parsed.message === "string"
      ? parsed.message
      : "Here is some guidance based on your finances.";

  const responseType = normalizeResponseType(parsed);
  if (responseType === "message") {
    return { type: "message", message };
  }

  const toStringArray = (value: unknown) =>
    Array.isArray(value)
      ? value.filter((item): item is string => typeof item === "string")
      : undefined;

  return {
    type: responseType,
    message,
    summary: typeof parsed.summary === "string" ? parsed.summary : undefined,
    healthScore:
      typeof parsed.healthScore === "number"
        ? parsed.healthScore
        : typeof parsed.healthScore === "string"
          ? Number(parsed.healthScore)
          : undefined,
    missingItems: toStringArray(parsed.missingItems),
    gaps: toStringArray(parsed.gaps),
    priorities: toStringArray(parsed.priorities),
    monthlyPlan: parseMonthlyPlan(parsed.monthlyPlan),
    savingsPlan: toStringArray(parsed.savingsPlan),
    tripPlans: parseTripPlans(parsed.tripPlans),
    lifePlanning: toStringArray(parsed.lifePlanning),
    actionItems: toStringArray(parsed.actionItems),
    tips: toStringArray(parsed.tips),
    suggestedGoals: parseSuggestedGoals(parsed.suggestedGoals),
  };
}

function isParseFailureMessage(message: string): boolean {
  return (
    message.includes(FINANCE_ANALYSIS_PARSE_ERROR) ||
    message === "Analysis completed but the response could not be parsed. Please try again."
  );
}

function buildAssistantChatTurn(
  result: FinanceAdviceResponse
): { role: "assistant"; content: string; monthlyPlan?: FinanceAdviceResponse["monthlyPlan"] } {
  return {
    role: "assistant",
    content: result.message,
    ...(result.monthlyPlan?.length ? { monthlyPlan: result.monthlyPlan } : {}),
  };
}

export async function runFinanceAssistant(input: {
  user: UserDocument;
  message: string;
  history?: {
    role: "user" | "assistant";
    content: string;
    attachments?: ChatAttachmentRef[];
    monthlyPlan?: FinanceAdviceResponse["monthlyPlan"];
  }[];
  attachmentIds?: string[];
  reportId?: string;
}): Promise<FinanceAdviceResponse> {
  const context = await loadFinanceContext(input.user._id);
  const goals = await loadFinanceGoals(input.user._id);
  const financeContext = formatFinanceContextForPrompt({ ...context, goals });
  const reportContext = input.reportId
    ? await loadFinanceReportFullContext(input.user._id, input.reportId)
    : null;
  const config = await resolveFinanceAgentConfig(input.user._id.toString());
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
    buildFinanceSystemPrompt(financeContext, {
      reportContext: reportContext ?? undefined,
      discussingGoals: Boolean(input.reportId),
    });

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
  let result: FinanceAdviceResponse | null = null;
  let lastRaw = "";

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    lastRaw = await runTrackedChat({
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
      feature: "finances",
    });

    result = parseFinanceAiRaw(lastRaw);
    if (result.type === "advice" || result.type === "analysis") {
      break;
    }
    if (result.type === "message" && !isParseFailureMessage(result.message)) {
      break;
    }
    if (attempt === maxAttempts - 1) {
      throw new Error(
        isParseFailureMessage(result.message)
          ? "Could not parse the response. Please try sending your message again."
          : result.message
      );
    }

    messages = [
      ...baseMessages,
      { role: "assistant", content: lastRaw.slice(0, 800) },
      {
        role: "user",
        content:
          'Reply with ONLY one valid JSON object. Use type "advice". Include monthlyPlan array when giving a budget or table. No markdown fences.',
      },
    ];
  }

  if (!result) {
    throw new Error("Chat failed. Please try again.");
  }

  if (input.reportId) {
    const assistantTurn = buildAssistantChatTurn(result);
    const userTurn = {
      role: "user" as const,
      content: input.message,
    };
    const prior = input.history ?? [];
    await saveFinanceConversation({
      userId: input.user._id,
      reportId: input.reportId,
      messages: [...prior, userTurn, assistantTurn],
    });
  }

  return result;
}

export async function runFinanceAnalysis(input: {
  user: UserDocument;
}): Promise<FinanceAdviceResponse> {
  const context = await loadFinanceContext(input.user._id);
  const goals = await loadFinanceGoals(input.user._id);
  const financeContext = formatFinanceContextForPrompt({ ...context, goals });
  const config = await resolveFinanceAgentConfig(input.user._id.toString());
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
        buildFinanceAnalysisPrompt(financeContext),
    },
    {
      role: "user",
      content:
        "Analyze my complete financial profile. Tell me what items I'm missing, gaps in my setup, a realistic monthly budget plan, savings goals, domestic trip ideas, and life planning advice for a better quality of life.",
    },
  ];

  let messages = [...baseMessages];
  const maxAttempts = 3;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (attempt >= 1) {
      messages = [
        {
          role: "system",
          content:
            (config?.systemPrompt ? `${config.systemPrompt}\n\n` : "") +
            buildFinanceAnalysisPrompt(financeContext, { compact: true }),
        },
        {
          role: "user",
          content:
            "Analyze my finances. Reply with ONLY one valid JSON object matching the schema. No markdown fences, no commentary. Max 3 items per array.",
        },
      ];
    }

    const raw = await runTrackedChat({
      userId: input.user._id,
      provider,
      model,
      messages,
      options: {
        model,
        temperature:
          attempt === 0 ? (config?.temperature ?? 0.4) : attempt === 1 ? 0.2 : 0.1,
        maxTokens,
        reasoningEffort: provider.id === "sarvam" ? undefined : config?.reasoningEffort,
        reasoningDisabled: provider.id === "sarvam",
      },
      feature: "finances",
    });

    const result = parseFinanceAiRaw(raw);
    if (result.type === "analysis" || result.type === "advice") {
      return result;
    }

    if (attempt === maxAttempts - 1) {
      throw new Error(
        result.message.includes(FINANCE_ANALYSIS_PARSE_ERROR)
          ? FINANCE_ANALYSIS_PARSE_ERROR
          : result.message || "Analysis failed. Please try again in a moment."
      );
    }

    messages = [
      ...(attempt >= 1 ? messages : baseMessages),
      {
        role: "assistant",
        content: raw.slice(0, 800),
      },
      {
        role: "user",
        content:
          "That was not valid JSON. Reply with ONLY one valid JSON object matching the schema. No markdown fences, no commentary before or after. Keep arrays to 3 items max. Use double quotes.",
      },
    ];
  }

  throw new Error("Analysis failed. Please try again in a moment.");
}

const REVISION_ANALYSIS_JSON_SCHEMA = `{
  "type": "analysis",
  "message": "string",
  "summary": "string",
  "healthScore": 75,
  "missingItems": ["string"],
  "gaps": ["string"],
  "priorities": ["string"],
  "monthlyPlan": [{ "category": "string", "amount": 0, "note": "string" }],
  "savingsPlan": ["string"],
  "actionItems": ["string"],
  "tips": ["string"],
  "revisionNote": "string"
}`;

function buildFinanceRevisionPrompt(input: {
  financeContext: string;
  parentReportContext: string;
  conversationContext: string;
  agreedMonthlyPlan?: string;
}) {
  const agreedSection = input.agreedMonthlyPlan
    ? `\n\nAGREED MONTHLY PLAN FROM CHAT (monthlyPlan in JSON MUST use these EXACT categories and amounts — do not change them):\n${input.agreedMonthlyPlan}`
    : "";

  return `You are an expert personal finance assistant. Formalize the user's chat discussion into an updated financial analysis report.

USER FINANCES:
${input.financeContext}

PREVIOUS REPORT (baseline — update only where chat overrides):
${input.parentReportContext}

CHAT DISCUSSION (source of truth for constraints and priorities):
${input.conversationContext}${agreedSection}

Respond with ONLY valid JSON (no markdown fences, no text before or after):
${REVISION_ANALYSIS_JSON_SCHEMA}

Rules:
- type MUST be "analysis".
- Version ${"{nextVersion}"} must reflect what was agreed in chat, NOT a fresh generic plan.
- If a monthly plan table appears in chat, copy it EXACTLY into monthlyPlan (same categories, same amounts). Do not recalculate or substitute different numbers.
- User constraints from chat are mandatory (e.g. multiple car EMIs, personal loan extra payoff, gold loan clearing).
- revisionNote: one sentence on what changed vs the previous report based on chat.
- summary and message: describe the agreed plan from chat; do not contradict the monthlyPlan table.
- priorities, actionItems, savingsPlan: align with chat; max 3 items each.
- monthlyPlan amounts must sum to ≤ monthly salary from USER FINANCES.
- Use actual numbers from USER FINANCES for EMIs/debts — never invent amounts.
- Output exactly one JSON object. No trailing commas. Use double quotes only.`;
}

export type FinanceRevisionResult = FinanceAdviceResponse & {
  revisionNote?: string;
};

async function runFinanceRevisionChat(input: {
  user: UserDocument;
  financeContext: string;
  parentReportContext: string;
  conversation: FinanceChatTurn[];
  conversationContext: string;
  agreedMonthlyPlan?: FinanceAdviceResponse["monthlyPlan"];
  currency: string;
  nextVersion: number;
}): Promise<FinanceRevisionResult> {
  const config = await resolveFinanceAgentConfig(input.user._id.toString());
  const provider = config
    ? providerRegistry.getProvider(config.provider)
    : await getDefaultProviderAsync();

  const model =
    config?.model ??
    provider.models[0]?.id ??
    (provider.id === "sarvam" ? "sarvam-30b" : "claude-3-5-haiku-latest");

  const maxTokens = config?.maxTokens ?? getOutputTokenLimit(model, 8192);
  const agreedPlanText = input.agreedMonthlyPlan?.length
    ? formatMonthlyPlanForPrompt(input.agreedMonthlyPlan, input.currency)
    : undefined;

  const systemContent =
    (config?.systemPrompt ? `${config.systemPrompt}\n\n` : "") +
    buildFinanceRevisionPrompt({
      financeContext: input.financeContext,
      parentReportContext: input.parentReportContext,
      conversationContext: input.conversationContext,
      agreedMonthlyPlan: agreedPlanText,
    }).replace("{nextVersion}", String(input.nextVersion));

  const historyMessages: ChatMessage[] = input.conversation.map((turn) => ({
    role: turn.role,
    content:
      turn.role === "assistant" && turn.monthlyPlan?.length
        ? `${turn.content}\n\nMonthly plan from this reply:\n${formatMonthlyPlanForPrompt(turn.monthlyPlan, input.currency)}`
        : turn.content,
  }));

  const baseMessages: ChatMessage[] = [
    { role: "system", content: systemContent },
    ...historyMessages,
    {
      role: "user",
      content: input.agreedMonthlyPlan?.length
        ? "Save our discussion as the formal analysis report. Copy the latest monthly plan table from chat exactly into monthlyPlan."
        : "Save our discussion as the formal analysis report. monthlyPlan must match what we agreed in chat.",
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
      feature: "finances",
    });

    const parsed = tryExtractJsonObject(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const record = parsed as Record<string, unknown>;
      const result = parseAdviceResponse(record);
      if (result.type === "analysis" || result.type === "advice") {
        const revisionNote =
          typeof record.revisionNote === "string"
            ? record.revisionNote
            : undefined;
        return { ...result, revisionNote };
      }
    }

    if (attempt === maxAttempts - 1) {
      const fallback = parseFinanceAiRaw(raw);
      throw new Error(
        fallback.message.includes(FINANCE_ANALYSIS_PARSE_ERROR)
          ? FINANCE_ANALYSIS_PARSE_ERROR
          : fallback.message || "Could not generate updated report."
      );
    }

    messages = [
      ...baseMessages,
      { role: "assistant", content: raw.slice(0, 800) },
      {
        role: "user",
        content:
          "Reply with ONLY one valid JSON object matching the schema. Include revisionNote. No markdown fences.",
      },
    ];
  }

  throw new Error("Could not generate updated report.");
}

export async function runFinanceRevisionFromChat(input: {
  user: UserDocument;
  parentReportId: string;
}) {
  await connectDB();
  const parent = await FinanceAnalysisReportModel.findOne({
    _id: input.parentReportId,
    userId: input.user._id,
  });
  if (!parent) {
    throw new Error("Report not found.");
  }

  const rootReportId = parent.rootReportId?.toString() ?? parent._id.toString();
  const conversation = await loadFinanceConversationMessages(
    input.user._id,
    rootReportId
  );
  const userMessages = conversation.filter((message) => message.role === "user");
  if (!userMessages.length) {
    throw new Error(
      "Chat with the report first, then generate an updated version from your discussion."
    );
  }

  const context = await loadFinanceContext(input.user._id);
  const goals = await loadFinanceGoals(input.user._id);
  const financeContext = formatFinanceContextForPrompt({ ...context, goals });
  const parentReportContext =
    (await loadFinanceReportFullContext(input.user._id, parent._id.toString())) ??
    "";
  const currency = parent.currency ?? context.profile.currency;
  const conversationContext = formatConversationForPrompt(conversation, currency);
  const agreedMonthlyPlan = getLatestChatMonthlyPlan(conversation);

  const familyReports = await FinanceAnalysisReportModel.find({
    userId: input.user._id,
    $or: [{ rootReportId }, { _id: rootReportId }],
  }).sort({ version: -1 });
  const nextVersion = (familyReports[0]?.version ?? 1) + 1;

  let result = await runFinanceRevisionChat({
    user: input.user,
    financeContext,
    parentReportContext,
    conversation,
    conversationContext,
    agreedMonthlyPlan,
    currency,
    nextVersion,
  });

  if (result.type !== "analysis" && result.type !== "advice") {
    throw new Error(result.message || "Could not generate updated report.");
  }

  if (agreedMonthlyPlan?.length) {
    result = {
      ...result,
      type: "analysis",
      monthlyPlan: enrichMonthlyPlanWithPercentages(
        agreedMonthlyPlan,
        context.profile.monthlySalary
      ),
      revisionNote:
        result.revisionNote ?? "Saved the monthly plan agreed in chat.",
    };
  }

  const saved = await FinanceAnalysisReportModel.create({
    userId: input.user._id,
    currency: parent.currency ?? context.profile.currency,
    healthScore: result.healthScore,
    summary: result.summary ?? result.message.slice(0, 500),
    revisionNote: result.revisionNote ?? `Updated after chat (v${nextVersion})`,
    rootReportId,
    parentReportId: parent._id,
    version: nextVersion,
    report: result,
  });

  return saved;
}
