const GREETING_ONLY = /^(hi|hello|hey|thanks|thank you|ok|okay|yes|no)[!.?\s]*$/i;

const DEV_KEYWORDS =
  /\b(create|build|add|implement|develop|fix|update|modify|refactor|deploy|sidebar|component|page|feature|ui|layout|button|menu|profile|tab|navbar|navigation|header)\b/i;

const CODE_PATTERNS =
  /\b(html|css|react|next\.?js|expo|typescript|javascript|api route|component)\b/i;

export function isDevRequest(message: string): boolean {
  const trimmed = message.trim();
  if (trimmed.length < 8) return false;
  if (GREETING_ONLY.test(trimmed)) return false;

  const looksLikeCodeDump =
    trimmed.includes("<!DOCTYPE") ||
    trimmed.includes("```") ||
    trimmed.startsWith("<html");

  if (looksLikeCodeDump) return false;

  return DEV_KEYWORDS.test(trimmed) || CODE_PATTERNS.test(trimmed);
}

/** Agent runs only for explicit build/code requests in chat — not casual questions. */
export function shouldRunAgent(message: string): boolean {
  return isDevRequest(message);
}
