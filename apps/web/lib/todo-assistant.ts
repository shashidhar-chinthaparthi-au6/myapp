import { getDefaultProviderAsync, providerRegistry } from "@myapp/ai";
import "@/lib/ai-credentials";
import type {
  AgentConfig,
  ChatMessage,
  TodoCategory,
  TodoChatMcq,
  TodoChatResponse,
  TodoStatus,
} from "@myapp/shared";
import { createTodoSchema, getOutputTokenLimit } from "@myapp/shared";
import { AIPreset, connectDB, Todo, type UserDocument } from "@myapp/db";
import { toTodoResponse } from "./serializers";
import { runTrackedChat } from "./usage-tracker";
import { resolveChatUserContent } from "./chat-context";
import type { ChatAttachmentRef } from "@myapp/shared";

const ASSISTANT_JSON_SCHEMA = `{
  "type": "message" | "mcq" | "create_todo" | "create_todos",
  "message": "text shown to the user",
  "mcq": {
    "question": "question text",
    "field": "field name e.g. category, status, due_date",
    "options": [{ "id": "value", "label": "Human label" }]
  },
  "todo": {
    "title": "short clear title",
    "description": "detailed formatted description with bullets if helpful",
    "category": "personal" | "work",
    "status": "todo" | "in_progress" | "done"
  },
  "todos": [
    {
      "title": "short clear title",
      "description": "detailed description",
      "category": "personal" | "work",
      "status": "todo" | "in_progress" | "done"
    }
  ]
}`;

export function buildTodoAssistantSystemPrompt(category: TodoCategory) {
  return `You are a friendly todo assistant. Help users create well-structured tasks from natural language.

Active tab category default: "${category}".

Respond with ONLY valid JSON matching this schema (no markdown fences, no text before or after the JSON):
${ASSISTANT_JSON_SCHEMA}

Rules:
- Use "mcq" when category, status, priority, or any important detail is missing or ambiguous. Provide 2-5 clear options.
- Use "create_todo" for a single task when you have enough info.
- Use "create_todos" when the user provides a list of multiple tasks (bullets, numbered list, or line-separated items). Put every task in the "todos" array in the same order as the user listed them. Do NOT combine multiple tasks into one.
- Use "message" for clarifying questions that don't fit MCQ, or brief confirmations before creating.
- Write professional todo titles (concise) and descriptions (clear details, line breaks or bullets).
- Default category to "${category}" unless the user clearly wants the other tab.
- Default status to "todo" unless the user says "in progress", "done", or similar for that item.
- Strip progress percentages (e.g. "0%") from titles; keep them in description if useful.
- After MCQ answers appear in the conversation, proceed toward create_todo or create_todos.
- Never invent due dates in todo objects; put timing notes in description only.
- When the user attaches documents, read them carefully and base tasks on that content.
- Output exactly one JSON object. Never output multiple JSON objects or prose after the JSON.`;
}

function extractBalancedJson(raw: string, start: number): string | null {
  const open = raw[start];
  const close = open === "{" ? "}" : open === "[" ? "]" : null;
  if (!close) return null;

  let depth = 0;
  let inString = false;
  let escape = false;

  for (let i = start; i < raw.length; i++) {
    const char = raw[i];
    if (inString) {
      if (escape) escape = false;
      else if (char === "\\") escape = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') {
      inString = true;
      continue;
    }
    if (char === open) depth++;
    else if (char === close) {
      depth--;
      if (depth === 0) return raw.slice(start, i + 1);
    }
  }
  return null;
}

function sanitizeJsonCandidate(raw: string): string {
  return raw
    .replace(/\u201c|\u201d/g, '"')
    .replace(/\u2018|\u2019/g, "'")
    .replace(/,\s*([}\]])/g, "$1")
    .replace(/:\s*undefined\b/g, ": null")
    .replace(/:\s*NaN\b/g, ": 0");
}

function repairTruncatedJson(raw: string): string {
  let s = raw.trim();
  const stack: string[] = [];
  let inString = false;
  let escape = false;

  for (const char of s) {
    if (inString) {
      if (escape) escape = false;
      else if (char === "\\") escape = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') {
      inString = true;
      continue;
    }
    if (char === "{") stack.push("}");
    else if (char === "[") stack.push("]");
    else if (char === "}" || char === "]") {
      if (stack.length && stack[stack.length - 1] === char) stack.pop();
    }
  }

  if (inString) s += '"';
  while (stack.length) s += stack.pop();
  return s;
}

function tryParseJson(raw: string): unknown | null {
  const attempts = [
    raw,
    sanitizeJsonCandidate(raw),
    repairTruncatedJson(raw),
    sanitizeJsonCandidate(repairTruncatedJson(raw)),
  ];

  for (const candidate of attempts) {
    try {
      return JSON.parse(candidate);
    } catch {
      continue;
    }
  }
  return null;
}

export function extractJsonObject(raw: string): unknown {
  const trimmed = raw.trim();
  if (!trimmed) throw new Error("Assistant returned empty response");

  const direct = tryParseJson(trimmed);
  if (direct !== null) return direct;

  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) {
    const fromFence = tryParseJson(fenced[1].trim());
    if (fromFence !== null) return fromFence;
  }

  let best: unknown | null = null;
  let bestLen = 0;

  for (let i = 0; i < trimmed.length; i++) {
    const char = trimmed[i];
    if (char !== "{" && char !== "[") continue;
    const candidate = extractBalancedJson(trimmed, i);
    if (!candidate) continue;

    const parsed =
      tryParseJson(candidate) ??
      tryParseJson(repairTruncatedJson(candidate));

    if (parsed && typeof parsed === "object" && candidate.length > bestLen) {
      best = parsed;
      bestLen = candidate.length;
    }
  }

  if (best !== null) return best;

  throw new Error("Assistant returned invalid JSON");
}

export function tryExtractJsonObject(raw: string): unknown | null {
  try {
    return extractJsonObject(raw);
  } catch {
    return null;
  }
}

function parseMcq(value: unknown): TodoChatMcq | undefined {
  if (!value || typeof value !== "object") return undefined;
  const mcq = value as Record<string, unknown>;
  if (typeof mcq.question !== "string" || typeof mcq.field !== "string") {
    return undefined;
  }
  if (!Array.isArray(mcq.options) || mcq.options.length < 2) return undefined;
  const options = mcq.options
    .map((opt) => {
      if (!opt || typeof opt !== "object") return null;
      const o = opt as Record<string, unknown>;
      if (typeof o.id !== "string" || typeof o.label !== "string") return null;
      return { id: o.id, label: o.label };
    })
    .filter(Boolean) as TodoChatMcq["options"];
  if (options.length < 2) return undefined;
  return { question: mcq.question, field: mcq.field, options };
}

function normalizeTodoPayload(
  todoPayload: Record<string, unknown>,
  defaultCategory: TodoCategory,
  agentConfigId?: string
) {
  return createTodoSchema.safeParse({
    title: todoPayload.title,
    description: todoPayload.description ?? "",
    category: todoPayload.category ?? defaultCategory,
    status: todoPayload.status ?? "todo",
    agentConfigId,
  });
}

async function createTodosInOrder(
  userId: UserDocument["_id"],
  items: Array<{
    title: string;
    description?: string;
    category: TodoCategory;
    status?: TodoStatus;
    agentConfigId?: string;
  }>
) {
  await connectDB();
  const base = Date.now();
  const created = [];

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const ts = new Date(base + (items.length - i) * 1000);
    const doc = await Todo.create({
      userId,
      title: item.title,
      description: item.description ?? "",
      category: item.category,
      status: item.status ?? "todo",
      agentConfigId: item.agentConfigId,
      createdAt: ts,
      updatedAt: ts,
    });
    created.push(toTodoResponse(doc, 0));
  }

  return created;
}

export async function resolveAgentConfig(
  userId: string,
  category: TodoCategory
): Promise<AgentConfig | null> {
  await connectDB();
  const preset =
    (await AIPreset.findOne({ userId, category, isDefault: true })) ??
    (await AIPreset.findOne({ userId, category }).sort({ createdAt: -1 }));
  if (!preset) return null;
  return {
    id: preset._id.toString(),
    name: preset.name,
    provider: preset.provider,
    model: preset.model,
    temperature: preset.temperature,
    maxTokens: preset.maxTokens ?? undefined,
    reasoningEffort: preset.reasoningEffort ?? undefined,
    category: preset.category ?? category,
    systemPrompt: preset.systemPrompt ?? undefined,
    isDefault: preset.isDefault,
    createdAt: preset.createdAt.toISOString(),
    updatedAt: preset.updatedAt.toISOString(),
  };
}

export async function runTodoAssistant(input: {
  user: UserDocument;
  message: string;
  category: TodoCategory;
  history?: {
    role: "user" | "assistant";
    content: string;
    attachments?: ChatAttachmentRef[];
  }[];
  attachmentIds?: string[];
  mcqAnswer?: { field: string; value: string };
}): Promise<TodoChatResponse> {
  const config = await resolveAgentConfig(input.user._id.toString(), input.category);
  const provider = config
    ? providerRegistry.getProvider(config.provider)
    : await getDefaultProviderAsync();

  const model =
    config?.model ??
    provider.models[0]?.id ??
    (provider.id === "sarvam" ? "sarvam-30b" : "claude-3-5-haiku-latest");

  const mcqSuffix = input.mcqAnswer
    ? `${input.mcqAnswer.field}: ${input.mcqAnswer.value}`
    : undefined;

  const { userContent, userImages, historyMessages } =
    await resolveChatUserContent({
      userId: input.user._id.toString(),
      message: input.message,
      attachmentIds: input.attachmentIds,
      history: input.history,
      mcqSuffix,
    });

  const messages: ChatMessage[] = [
    {
      role: "system",
      content:
        (config?.systemPrompt
          ? `${config.systemPrompt}\n\n`
          : "") + buildTodoAssistantSystemPrompt(input.category),
    },
    ...historyMessages,
    {
      role: "user",
      content: userContent,
      images: userImages.length ? userImages : undefined,
    },
  ];

  const raw = await runTrackedChat({
    userId: input.user._id,
    provider,
    model,
    messages,
    options: {
      model,
      temperature: config?.temperature ?? 0.3,
      maxTokens: config?.maxTokens ?? getOutputTokenLimit(model, 4096),
      reasoningEffort: provider.id === "sarvam" ? undefined : config?.reasoningEffort,
      reasoningDisabled: provider.id === "sarvam",
    },
    feature: "todos",
  });

  const parsed = extractJsonObject(raw) as Record<string, unknown>;
  const type = parsed.type;
  const message =
    typeof parsed.message === "string"
      ? parsed.message
      : "I couldn't format that. Please try again.";

  if (type === "mcq") {
    const mcq = parseMcq(parsed.mcq);
    if (mcq) {
      return { type: "mcq", message, mcq };
    }
    return { type: "message", message };
  }

  if (type === "create_todos" && Array.isArray(parsed.todos)) {
    const validatedItems = parsed.todos
      .map((item) => {
        if (!item || typeof item !== "object") return null;
        const result = normalizeTodoPayload(
          item as Record<string, unknown>,
          input.category,
          config?.id
        );
        return result.success ? result.data : null;
      })
      .filter(Boolean) as Array<{
      title: string;
      description?: string;
      category: TodoCategory;
      status?: TodoStatus;
      agentConfigId?: string;
    }>;

    if (validatedItems.length === 0) {
      return {
        type: "message",
        message:
          "I couldn't parse those tasks. Try one task per line with a clear title.",
      };
    }

    const todos = await createTodosInOrder(input.user._id, validatedItems);
    return {
      type: "todos_created",
      message:
        message ||
        `Created ${todos.length} task${todos.length === 1 ? "" : "s"} in ${input.category}.`,
      todos,
    };
  }

  if (type === "create_todo" && parsed.todo && typeof parsed.todo === "object") {
    const validated = normalizeTodoPayload(
      parsed.todo as Record<string, unknown>,
      input.category,
      config?.id
    );

    if (!validated.success) {
      return {
        type: "message",
        message:
          "I need a bit more detail. What's the main title for this task?",
      };
    }

    const [todo] = await createTodosInOrder(input.user._id, [validated.data]);
    return {
      type: "todo_created",
      message: message || `Created task "${todo.title}".`,
      todo,
    };
  }

  return { type: "message", message };
}
