import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import {
  ALLOWED_ATTACHMENT_MIME_TYPES,
  MAX_ATTACHMENTS_PER_MESSAGE,
  saveChatAttachment,
} from "@/lib/chat-attachments";
import type { ChatFeature } from "@myapp/shared";

export async function POST(request: Request) {
  try {
    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const featureRaw = formData.get("feature");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    const feature: ChatFeature =
      featureRaw === "finances"
        ? "finances"
        : featureRaw === "health"
          ? "health"
          : "todos";

    const mimeType = file.type || "application/octet-stream";
    if (!ALLOWED_ATTACHMENT_MIME_TYPES.has(mimeType)) {
      return NextResponse.json(
        {
          error:
            "Unsupported file type. Use PDF, text, CSV, JSON, or images (JPEG/PNG/WebP/GIF).",
        },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const attachment = await saveChatAttachment({
      userId: user._id.toString(),
      name: file.name || "attachment",
      mimeType,
      buffer,
      feature,
    });

    return NextResponse.json({ attachment });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Upload failed" },
      { status: 400 }
    );
  }
}

export { MAX_ATTACHMENTS_PER_MESSAGE };
