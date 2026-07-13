import { ExerciseItem, ExerciseLog } from "@myapp/db";
import { connectDB } from "@myapp/db";
import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { getOrCreateHealthProfile } from "@/lib/diet-context";
import { toExerciseOverview } from "@/lib/serializers";

export async function GET(request: Request) {
  try {
    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await connectDB();
    const profile = await getOrCreateHealthProfile(user._id);
    const [exercises, logs] = await Promise.all([
      ExerciseItem.find({ userId: user._id }).sort({ createdAt: -1 }),
      ExerciseLog.find({ userId: user._id }).sort({ loggedAt: -1 }).limit(100),
    ]);

    return NextResponse.json(toExerciseOverview(profile, exercises, logs));
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to load exercise",
      },
      { status: 500 }
    );
  }
}
