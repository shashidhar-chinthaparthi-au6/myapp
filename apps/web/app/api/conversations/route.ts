import { AIPreset, Conversation } from "@myapp/db";
import { createConversationSchema } from "@myapp/shared";
import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";

export async function GET(request: Request) {
  try {
    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const conversations = await Conversation.find({ userId: user._id })
      .sort({ updatedAt: -1 })
      .select("title presetId messages createdAt updatedAt");

    return NextResponse.json(
      conversations.map((c) => ({
        id: c._id.toString(),
        title: c.title,
        presetId: c.presetId?.toString(),
        messageCount: c.messages.length,
        createdAt: c.createdAt.toISOString(),
        updatedAt: c.updatedAt.toISOString(),
      }))
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to load conversations",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = createConversationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const conversation = await Conversation.create({
      userId: user._id,
      title: parsed.data.title ?? "New conversation",
      presetId: parsed.data.presetId,
      messages: [],
    });

    return NextResponse.json(
      {
        id: conversation._id.toString(),
        title: conversation.title,
        presetId: conversation.presetId?.toString(),
        messageCount: 0,
        messages: [],
        createdAt: conversation.createdAt.toISOString(),
        updatedAt: conversation.updatedAt.toISOString(),
      },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to create conversation",
      },
      { status: 500 }
    );
  }
}
