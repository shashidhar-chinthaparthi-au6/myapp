import { ExerciseItem } from "@myapp/db";
import { connectDB } from "@myapp/db";
import { createExerciseItemSchema } from "@myapp/shared";
import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { toExerciseItemResponse } from "@/lib/serializers";

export async function GET(request: Request) {
  try {
    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await connectDB();
    const items = await ExerciseItem.find({ userId: user._id }).sort({
      createdAt: -1,
    });
    return NextResponse.json(items.map(toExerciseItemResponse));
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load" },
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
    const parsed = createExerciseItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    await connectDB();
    const item = await ExerciseItem.create({
      userId: user._id,
      ...parsed.data,
      frequency: parsed.data.frequency ?? "",
      notes: parsed.data.notes ?? "",
    });

    return NextResponse.json(toExerciseItemResponse(item), { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to create" },
      { status: 500 }
    );
  }
}
