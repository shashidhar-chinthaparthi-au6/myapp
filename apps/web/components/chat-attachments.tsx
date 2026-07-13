"use client";

import type { ChatAttachmentRef } from "@myapp/shared";

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ChatAttachmentList({
  attachments,
  align = "start",
}: {
  attachments: ChatAttachmentRef[];
  align?: "start" | "end";
}) {
  if (!attachments.length) return null;

  return (
    <div
      className={`mt-1.5 flex flex-wrap gap-1.5 ${
        align === "end" ? "justify-end" : "justify-start"
      }`}
    >
      {attachments.map((file) => (
        <a
          key={file.id}
          href={`/api/chat/attachments/${file.id}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex max-w-full items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--background)] px-2 py-1 text-xs text-[var(--muted)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
          title={file.name}
        >
          <span aria-hidden>📎</span>
          <span className="truncate">{file.name}</span>
          <span className="shrink-0 opacity-70">({formatSize(file.size)})</span>
        </a>
      ))}
    </div>
  );
}

export function PendingAttachmentChips({
  attachments,
  uploading,
  onRemove,
}: {
  attachments: ChatAttachmentRef[];
  uploading?: boolean;
  onRemove: (id: string) => void;
}) {
  if (!attachments.length && !uploading) return null;

  return (
    <div className="mb-2 flex flex-wrap gap-2">
      {attachments.map((file) => (
        <span
          key={file.id}
          className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--background)] px-2.5 py-1 text-xs"
        >
          <span className="truncate max-w-[140px]">{file.name}</span>
          <button
            type="button"
            onClick={() => onRemove(file.id)}
            className="text-[var(--muted)] hover:text-red-300"
            aria-label={`Remove ${file.name}`}
          >
            ×
          </button>
        </span>
      ))}
      {uploading && (
        <span className="text-xs text-[var(--muted)]">Uploading...</span>
      )}
    </div>
  );
}
