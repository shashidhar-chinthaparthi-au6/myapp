import { Comment, Todo } from "@myapp/db";
import { connectDB } from "@myapp/db";
import { createCommentSchema } from "@myapp/shared";
import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { toCommentResponse } from "@/lib/serializers";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  try {
    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const parsed = createCommentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    await connectDB();
    const todo = await Todo.findOne({ _id: id, userId: user._id });
    if (!todo) {
      return NextResponse.json({ error: "Todo not found" }, { status: 404 });
    }

    const authorName =
      user.name ?? user.githubUsername ?? user.email.split("@")[0];

    const comment = await Comment.create({
      todoId: todo._id,
      userId: user._id,
      content: parsed.data.content,
      authorName,
    });

    return NextResponse.json(toCommentResponse(comment), { status: 201 });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to add comment",
      },
      { status: 500 }
    );
  }
}
