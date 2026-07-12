import type { AIProvider, ChatOptions } from "./types";
import type { ChatMessage } from "@myapp/shared";

export async function collectChat(
  provider: AIProvider,
  messages: ChatMessage[],
  options: ChatOptions
): Promise<string> {
  let text = "";
  for await (const chunk of provider.chat(messages, options)) {
    text += chunk;
  }
  return text;
}
