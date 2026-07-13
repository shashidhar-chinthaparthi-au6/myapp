import type {
  ChatAttachmentRef,
  ChatFeature,
  ChatImagePart,
  ChatMessage,
} from "@myapp/shared";
import {
  buildAttachmentContext,
  loadUserAttachments,
  toAttachmentRef,
} from "./chat-attachments";

type HistoryTurn = {
  role: "user" | "assistant";
  content: string;
  attachments?: ChatAttachmentRef[];
};

type LoadedAttachment = {
  name: string;
  mimeType: string;
  extractedText?: string;
  data?: Buffer | null;
};

function isImage(mimeType: string) {
  return mimeType.startsWith("image/");
}

function splitAttachments(docs: LoadedAttachment[]) {
  const images: ChatImagePart[] = [];
  const textDocs: LoadedAttachment[] = [];

  for (const doc of docs) {
    if (isImage(doc.mimeType) && doc.data) {
      images.push({
        mimeType: doc.mimeType,
        data: Buffer.from(doc.data).toString("base64"),
      });
    } else {
      textDocs.push(doc);
    }
  }

  return { images, textDocs };
}

function imageNote(docs: LoadedAttachment[]): string {
  const names = docs
    .filter((d) => isImage(d.mimeType))
    .map((d) => d.name);
  if (names.length === 0) return "";
  return `\n\nAttached image${names.length === 1 ? "" : "s"}: ${names.join(
    ", "
  )}. Read the image content carefully and extract any relevant details.`;
}

function enrich(content: string, docs: LoadedAttachment[]): string {
  const textContext = buildAttachmentContext(
    docs
      .filter((d) => !isImage(d.mimeType))
      .map((d) => ({
        name: d.name,
        mimeType: d.mimeType,
        extractedText: d.extractedText,
      }))
  );
  return `${content}${textContext}${imageNote(docs)}`;
}

export async function resolveChatUserContent(input: {
  userId: string;
  message: string;
  attachmentIds?: string[];
  history?: HistoryTurn[];
  mcqSuffix?: string;
}) {
  const currentAttachments = input.attachmentIds?.length
    ? ((await loadUserAttachments(
        input.userId,
        input.attachmentIds
      )) as unknown as LoadedAttachment[])
    : [];

  let userContent = input.message;
  if (input.mcqSuffix) {
    userContent = `${userContent}\n\n[MCQ answer] ${input.mcqSuffix}`;
  }
  userContent = enrich(userContent, currentAttachments);

  const { images: userImages } = splitAttachments(currentAttachments);

  const historyMessages: ChatMessage[] = [];

  for (const turn of input.history ?? []) {
    if (turn.role === "assistant" || !turn.attachments?.length) {
      historyMessages.push({ role: turn.role, content: turn.content });
      continue;
    }

    const turnDocs = (await loadUserAttachments(
      input.userId,
      turn.attachments.map((a) => a.id)
    )) as unknown as LoadedAttachment[];

    const { images } = splitAttachments(turnDocs);

    historyMessages.push({
      role: turn.role,
      content: enrich(turn.content, turnDocs),
      images: images.length ? images : undefined,
    });
  }

  const currentAttachmentRefs = currentAttachments.map((a) =>
    toAttachmentRef(a as never)
  );

  return {
    userContent,
    userImages,
    historyMessages,
    currentAttachmentRefs,
  };
}

export type { ChatFeature };
