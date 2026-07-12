"use client";

import type { AIPreset } from "@myapp/shared";
import { getOutputTokenLimit } from "@myapp/shared";

interface TokenUsageBarProps {
  preset: AIPreset | undefined;
  sessionTokens: number;
  lastRequestTokens?: number;
}

export function TokenUsageBar({
  preset,
  sessionTokens,
  lastRequestTokens,
}: TokenUsageBarProps) {
  const maxTokens = preset
    ? getOutputTokenLimit(preset.model, preset.maxTokens)
    : 4096;

  const pct = Math.min(100, Math.round((sessionTokens / maxTokens) * 100));

  return (
    <div className="border-b border-[var(--border)] bg-[var(--surface)] px-4 py-2">
      <div className="mx-auto flex max-w-full flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-4 text-[var(--muted)]">
          <span>
            Model:{" "}
            <span className="text-[var(--foreground)]">
              {preset ? `${preset.provider}/${preset.model}` : "—"}
            </span>
          </span>
          <span>
            Max output:{" "}
            <span className="text-[var(--foreground)]">
              {maxTokens.toLocaleString()}
            </span>
          </span>
        </div>
        <div className="flex min-w-[200px] flex-1 items-center gap-3">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--background)]">
            <div
              className={`h-full rounded-full transition-all ${
                pct > 85
                  ? "bg-red-500"
                  : pct > 60
                    ? "bg-amber-500"
                    : "bg-[var(--accent)]"
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <span className="whitespace-nowrap text-[var(--foreground)]">
            {sessionTokens.toLocaleString()} / {maxTokens.toLocaleString()} tokens
          </span>
        </div>
        {lastRequestTokens !== undefined && (
          <span className="text-[var(--muted)]">
            Last: {lastRequestTokens.toLocaleString()}
          </span>
        )}
      </div>
    </div>
  );
}
