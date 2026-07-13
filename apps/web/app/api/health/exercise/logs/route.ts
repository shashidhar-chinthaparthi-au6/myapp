import { ExerciseLog } from "@myapp/db";
import { connectDB } from "@myapp/db";
import { createExerciseLogSchema } from "@myapp/shared";
import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { toExerciseLogResponse } from "@/lib/serializers";

export async function POST(request: Request) {
  try {
    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const parsed = createExerciseLogSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid input" }, { status: 400 });
    }

    await connectDB();
    const log = await ExerciseLog.create({
      userId: user._id,
      name: parsed.data.name,
      exerciseType: parsed.data.exerciseType ?? "other",
      durationMinutes: parsed.data.durationMinutes,
      caloriesBurned: parsed.data.caloriesBurned,
      loggedAt: parsed.data.loggedAt ? new Date(parsed.data.loggedAt) : new Date(),
      notes: parsed.data.notes ?? "",
    });

    return NextResponse.json(toExerciseLogResponse(log), { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to log" },
      { status: 500 }
    );
  }
}
