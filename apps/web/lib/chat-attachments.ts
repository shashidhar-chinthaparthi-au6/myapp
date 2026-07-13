import { ChatAttachment, connectDB } from "@myapp/db";
import type { ChatAttachmentRef, ChatFeature } from "@myapp/shared";
import type { Types } from "mongoose";

export const MAX_ATTACHMENT_SIZE = 5 * 1024 * 1024;
export const MAX_ATTACHMENTS_PER_MESSAGE = 5;
export const MAX_EXTRACTED_TEXT = 50_000;

const TEXT_MIME_TYPES = new Set([
  "text/plain",
  "text/markdown",
  "text/csv",
  "text/html",
  "application/json",
  "application/xml",
  "text/xml",
]);

const IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

export const ALLOWED_ATTACHMENT_MIME_TYPES = new Set([
  ...TEXT_MIME_TYPES,
  ...IMAGE_MIME_TYPES,
  "application/pdf",
]);

function truncateText(text: string): string {
  if (text.length <= MAX_EXTRACTED_TEXT) return text;
  return `${text.slice(0, MAX_EXTRACTED_TEXT)}\n\n[Truncated — document exceeded ${MAX_EXTRACTED_TEXT.toLocaleString()} characters]`;
}

async function extractPdfText(buffer: Buffer): Promise<string> {
  try {
    const pdfModule = await import("pdf-parse");
    const pdfParse =
      "default" in pdfModule && typeof pdfModule.default === "function"
        ? pdfModule.default
        : (pdfModule as unknown as (buf: Buffer) => Promise<{ text?: string }>);
    const result = await pdfParse(buffer);
    return result.text?.trim() ?? "";
  } catch {
    return "";
  }
}

export async function extractAttachmentText(
  buffer: Buffer,
  mimeType: string,
  name: string
): Promise<string> {
  if (TEXT_MIME_TYPES.has(mimeType)) {
    return truncateText(buffer.toString("utf8").trim());
  }

  if (mimeType === "application/pdf") {
    const text = await extractPdfText(buffer);
    if (text) return truncateText(text);
    return `[PDF "${name}" — no extractable text; file saved for reference]`;
  }

  if (IMAGE_MIME_TYPES.has(mimeType)) {
    return `[Image "${name}" attached — refer to filename; pixel content not extracted]`;
  }

  return `[File "${name}" (${mimeType}) attached]`;
}

export function toAttachmentRef(doc: {
  _id: Types.ObjectId;
  name: string;
  mimeType: string;
  size: number;
  extractedText?: string;
}): ChatAttachmentRef {
  return {
    id: doc._id.toString(),
    name: doc.name,
    mimeType: doc.mimeType,
    size: doc.size,
    hasText: Boolean(doc.extractedText?.trim()),
  };
}

export async function saveChatAttachment(input: {
  userId: string;
  name: string;
  mimeType: string;
  buffer: Buffer;
  feature: ChatFeature;
}) {
  if (!ALLOWED_ATTACHMENT_MIME_TYPES.has(input.mimeType)) {
    throw new Error(`Unsupported file type: ${input.mimeType}`);
  }
  if (input.buffer.length > MAX_ATTACHMENT_SIZE) {
    throw new Error(`File too large (max ${MAX_ATTACHMENT_SIZE / (1024 * 1024)}MB)`);
  }

  await connectDB();

  const extractedText = await extractAttachmentText(
    input.buffer,
    input.mimeType,
    input.name
  );

  const doc = await ChatAttachment.create({
    userId: input.userId,
    name: input.name,
    mimeType: input.mimeType,
    size: input.buffer.length,
    feature: input.feature,
    extractedText,
    data: input.buffer,
  });

  return toAttachmentRef(doc);
}

export async function loadUserAttachments(
  userId: string,
  attachmentIds: string[]
) {
  if (attachmentIds.length === 0) return [];

  await connectDB();

  const docs = await ChatAttachment.find({
    _id: { $in: attachmentIds },
    userId,
  }).select("+data");

  const byId = new Map(docs.map((d) => [d._id.toString(), d]));
  return attachmentIds
    .map((id) => byId.get(id))
    .filter(Boolean) as typeof docs;
}

export function buildAttachmentContext(
  attachments: Array<{ name: string; extractedText?: string; mimeType: string }>
): string {
  if (attachments.length === 0) return "";

  const sections = attachments.map((file) => {
    const body = file.extractedText?.trim()
      ? file.extractedText.trim()
      : `[No text content extracted from ${file.name}]`;
    return `--- ${file.name} (${file.mimeType}) ---\n${body}`;
  });

  return `\n\nAttached documents:\n${sections.join("\n\n")}`;
}

export function enrichTurnContent(
  content: string,
  attachments: Array<{ name: string; extractedText?: string; mimeType: string }>
): string {
  const context = buildAttachmentContext(attachments);
  if (!context) return content;
  return `${content}${context}`;
}

export async function getChatAttachmentForDownload(
  userId: string,
  attachmentId: string
) {
  await connectDB();
  return ChatAttachment.findOne({ _id: attachmentId, userId }).select("+data");
}
