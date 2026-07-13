import type { ChatMessage, ChatOptions, AIProvider } from "../types";
import { resolveAIProviderSettings } from "../credentials";

export class AnthropicProvider implements AIProvider {
  id = "anthropic" as const;
  name = "Anthropic";

  models = [
    {
      id: "claude-sonnet-4-20250514",
      name: "Claude Sonnet 4",
      contextWindow: 200000,
    },
    {
      id: "claude-3-5-haiku-20241022",
      name: "Claude 3.5 Haiku",
      contextWindow: 200000,
    },
  ];

  isConfigured() {
    return false;
  }

  async *chat(
    messages: ChatMessage[],
    options: ChatOptions
  ): AsyncGenerator<string> {
    const settings = await resolveAIProviderSettings(this.id);
    if (!settings?.apiKey) {
      throw new Error(
        "Anthropic is not configured. Add an API key in Settings → AI Providers."
      );
    }

    const systemMessage = messages.find((m) => m.role === "system");
    const chatMessages = messages.filter((m) => m.role !== "system");

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": settings.apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: options.model,
        max_tokens:
          settings.maxOutputTokens ?? options.maxTokens ?? 4096,
        temperature: options.temperature ?? 0.7,
        system: systemMessage?.content,
        messages: chatMessages.map((m) => {
          const role = m.role === "assistant" ? "assistant" : "user";
          if (m.images?.length) {
            return {
              role,
              content: [
                ...(m.content ? [{ type: "text", text: m.content }] : []),
                ...m.images.map((img) => ({
                  type: "image",
                  source: {
                    type: "base64",
                    media_type: img.mimeType,
                    data: img.data,
                  },
                })),
              ],
            };
          }
          return { role, content: m.content };
        }),
        stream: true,
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      throw new Error(`Anthropic API error: ${response.status} ${err}`);
    }

    const reader = response.body?.getReader();
    if (!reader) throw new Error("No response stream from Anthropic");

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
        if (!data || data === "[DONE]") continue;

        try {
          const parsed = JSON.parse(data);
          if (
            parsed.type === "content_block_delta" &&
            parsed.delta?.type === "text_delta"
          ) {
            yield parsed.delta.text;
          }
        } catch {
          // skip malformed chunks
        }
      }
    }
  }
}
