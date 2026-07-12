import { Comment, Todo } from "@myapp/db";
import { connectDB } from "@myapp/db";
import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";

type Params = { params: Promise<{ id: string; commentId: string }> };

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const user = await getAuthUser(_request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id, commentId } = await params;
    await connectDB();

    const todo = await Todo.findOne({ _id: id, userId: user._id });
    if (!todo) {
      return NextResponse.json({ error: "Todo not found" }, { status: 404 });
    }

    const result = await Comment.deleteOne({
      _id: commentId,
      todoId: todo._id,
      userId: user._id,
    });

    if (result.deletedCount === 0) {
      return NextResponse.json({ error: "Comment not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to delete comment",
      },
      { status: 500 }
    );
  }
}
