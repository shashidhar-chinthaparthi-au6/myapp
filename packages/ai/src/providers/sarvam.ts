import type { ChatMessage, ChatOptions, AIProvider } from "../types";
import { getOutputTokenLimit } from "@myapp/shared";

const SARVAM_BASE_URL = "https://api.sarvam.ai/v1";

export class SarvamProvider implements AIProvider {
  id = "sarvam" as const;
  name = "Sarvam AI";

  models = [
    { id: "sarvam-30b", name: "Sarvam 30B", contextWindow: 64000 },
    { id: "sarvam-105b", name: "Sarvam 105B", contextWindow: 128000 },
  ];

  isConfigured() {
    return Boolean(process.env.SARVAM_API_KEY);
  }

  async *chat(
    messages: ChatMessage[],
    options: ChatOptions
  ): AsyncGenerator<string> {
    const apiKey = process.env.SARVAM_API_KEY;
    if (!apiKey) {
      throw new Error("SARVAM_API_KEY is not configured");
    }

    const body: Record<string, unknown> = {
      model: options.model,
      messages,
      temperature: options.temperature ?? 0.5,
      stream: true,
      max_tokens: getOutputTokenLimit(options.model, options.maxTokens),
    };
    if (options.reasoningEffort) {
      body.reasoning_effort = options.reasoningEffort;
    }

    const response = await fetch(`${SARVAM_BASE_URL}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-subscription-key": apiKey,
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const err = await response.text();
      throw new Error(`Sarvam API error: ${response.status} ${err}`);
    }

    const reader = response.body?.getReader();
    if (!reader) throw new Error("No response stream from Sarvam");

    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        if (!line.startsWith("data: ")) continue;
        const data = line.slice(6).trim();
        if (data === "[DONE]") return;

        try {
          const parsed = JSON.parse(data);
          const content = parsed.choices?.[0]?.delta?.content;
          if (content) yield content;
        } catch {
          // skip malformed chunks
        }
      }
    }
  }
}
