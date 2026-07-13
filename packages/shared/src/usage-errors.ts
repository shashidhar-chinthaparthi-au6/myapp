import type { UsageLimitExceededDetails } from "./types";

export class UsageLimitError extends Error {
  code = "USAGE_LIMIT_EXCEEDED" as const;
  details: UsageLimitExceededDetails;

  constructor(message: string, details: UsageLimitExceededDetails) {
    super(message);
    this.name = "UsageLimitError";
    this.details = details;
  }
}

export function isUsageLimitError(error: unknown): error is UsageLimitError {
  return error instanceof UsageLimitError;
}

export function parseUsageLimitFromResponse(body: {
  error?: string;
  code?: string;
  details?: unknown;
}): UsageLimitError | null {
  if (body.code !== "USAGE_LIMIT_EXCEEDED" || !body.details) return null;
  return new UsageLimitError(
    body.error ?? "Usage limit exceeded",
    body.details as UsageLimitExceededDetails
  );
}
