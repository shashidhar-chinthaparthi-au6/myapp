import { Comment, Todo } from "@myapp/db";
import { connectDB } from "@myapp/db";
import { createTodoSchema, todoCategorySchema } from "@myapp/shared";
import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { toTodoResponse } from "@/lib/serializers";

export async function GET(request: Request) {
  try {
    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const categoryParam = searchParams.get("category");
    const filter: Record<string, unknown> = { userId: user._id };

    if (categoryParam) {
      const parsed = todoCategorySchema.safeParse(categoryParam);
      if (!parsed.success) {
        return NextResponse.json({ error: "Invalid category" }, { status: 400 });
      }
      filter.category = parsed.data;
    }

    await connectDB();
    const todos = await Todo.find(filter).sort({ updatedAt: -1 });

    const counts = await Comment.aggregate([
      {
        $match: {
          todoId: { $in: todos.map((t) => t._id) },
        },
      },
      { $group: { _id: "$todoId", count: { $sum: 1 } } },
    ]);
    const countMap = new Map(
      counts.map((c) => [c._id.toString(), c.count as number])
    );

    return NextResponse.json(
      todos.map((t) => toTodoResponse(t, countMap.get(t._id.toString()) ?? 0))
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load todos" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = createTodoSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    await connectDB();
    const todo = await Todo.create({
      userId: user._id,
      ...parsed.data,
      description: parsed.data.description ?? "",
      status: parsed.data.status ?? "todo",
    });

    return NextResponse.json(toTodoResponse(todo, 0), { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to create todo" },
      { status: 500 }
    );
  }
}
