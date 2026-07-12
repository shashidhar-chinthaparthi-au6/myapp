export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

/** Sarvam starter tier caps output at 4096 for all models. Override via SARVAM_MAX_OUTPUT_TOKENS. */
function getSarvamOutputCap(): number {
  const env = process.env.SARVAM_MAX_OUTPUT_TOKENS;
  if (env) {
    const parsed = Number.parseInt(env, 10);
    if (!Number.isNaN(parsed) && parsed > 0) return parsed;
  }
  return 4096;
}

export function getOutputTokenLimit(
  model: string,
  presetMax?: number
): number {
  const tierMax = model.startsWith("sarvam-")
    ? getSarvamOutputCap()
    : model.includes("105b")
      ? 8192
      : 4096;
  if (presetMax) return Math.min(presetMax, tierMax);
  return tierMax;
}

export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

export function sumMessageTokens(
  messages: { role: string; content: string }[]
): number {
  return messages.reduce((sum, m) => sum + estimateTokens(m.content), 0);
}
