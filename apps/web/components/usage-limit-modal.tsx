"use client";

import type { UsageLimitExceededDetails } from "@myapp/shared";
import Link from "next/link";

interface UsageLimitModalProps {
  details: UsageLimitExceededDetails | null;
  onClose: () => void;
}

const PROVIDER_NAMES: Record<string, string> = {
  sarvam: "Sarvam AI",
  openai: "OpenAI",
  anthropic: "Anthropic",
};

export function UsageLimitModal({ details, onClose }: UsageLimitModalProps) {
  if (!details) return null;

  const resetDate = new Date(details.resetsAt).toLocaleDateString(undefined, {
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-xl border border-amber-500/40 bg-[var(--surface)] p-6 shadow-xl"
      >
        <div className="mb-4 flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-500/20 text-lg">
            ⚠
          </div>
          <div>
            <h2 className="text-lg font-semibold text-amber-200">
              Usage limit reached
            </h2>
            <p className="mt-1 text-sm text-[var(--muted)]">
              {PROVIDER_NAMES[details.provider] ?? details.provider} monthly
              limit exceeded.
            </p>
          </div>
        </div>

        <p className="mb-4 text-sm text-[var(--foreground)]">{details.message}</p>

        <div className="mb-4 space-y-2 rounded-lg border border-[var(--border)] bg-[var(--background)] p-3 text-sm">
          <div className="flex justify-between">
            <span className="text-[var(--muted)]">Tokens used</span>
            <span>
              {details.usedTokens.toLocaleString()} /{" "}
              {details.limitTokens.toLocaleString()}
            </span>
          </div>
          {details.limitCostUsd != null && (
            <div className="flex justify-between">
              <span className="text-[var(--muted)]">Est. cost</span>
              <span>
                ${details.usedCostUsd.toFixed(4)} / $
                {details.limitCostUsd.toFixed(2)}
              </span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-[var(--muted)]">Resets on</span>
            <span>{resetDate}</span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/settings/usage"
            className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white"
            onClick={onClose}
          >
            View usage & limits
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm hover:border-[var(--muted)]"
          >
            Dismiss
          </button>
        </div>
      </div>
    </div>
  );
}
