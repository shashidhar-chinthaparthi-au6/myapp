import type { ChatMessage, ChatOptions, AIProvider } from "../types";
import { resolveAIProviderSettings } from "../credentials";
import { getOutputTokenLimit } from "@myapp/shared";

export class OpenAIProvider implements AIProvider {
  id = "openai" as const;
  name = "OpenAI";

  models = [
    { id: "gpt-4o-mini", name: "GPT-4o Mini", contextWindow: 128000 },
    { id: "gpt-4o", name: "GPT-4o", contextWindow: 128000 },
    { id: "gpt-4.1-mini", name: "GPT-4.1 Mini", contextWindow: 128000 },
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
      throw new Error("OpenAI is not configured. Add an API key in Settings → AI Providers.");
    }

    const baseUrl = settings.baseUrl ?? "https://api.openai.com/v1";

    const serializedMessages = messages.map((m) => {
      if (m.images?.length && m.role !== "system") {
        return {
          role: m.role,
          content: [
            ...(m.content ? [{ type: "text", text: m.content }] : []),
            ...m.images.map((img) => ({
              type: "image_url",
              image_url: {
                url: `data:${img.mimeType};base64,${img.data}`,
              },
            })),
          ],
        };
      }
      return { role: m.role, content: m.content };
    });

    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${settings.apiKey}`,
      },
      body: JSON.stringify({
        model: options.model,
        messages: serializedMessages,
        temperature: options.temperature ?? 0.5,
        max_tokens: getOutputTokenLimit(
          options.model,
          settings.maxOutputTokens ?? options.maxTokens
        ),
        stream: true,
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      throw new Error(`OpenAI API error: ${response.status} ${err}`);
    }

    const reader = response.body?.getReader();
    if (!reader) throw new Error("No response stream from OpenAI");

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
