import { HealthProfile } from "@myapp/db";
import { connectDB } from "@myapp/db";
import { upsertHealthProfileSchema } from "@myapp/shared";
import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { toHealthProfileResponse } from "@/lib/serializers";

export async function GET(request: Request) {
  try {
    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await connectDB();
    let profile = await HealthProfile.findOne({ userId: user._id });
    if (!profile) {
      profile = await HealthProfile.create({ userId: user._id });
    }

    return NextResponse.json(toHealthProfileResponse(profile));
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to load profile",
      },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = upsertHealthProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    await connectDB();
    const profile =     await HealthProfile.findOneAndUpdate(
      { userId: user._id },
      {
        dateOfBirth: parsed.data.dateOfBirth ?? "",
        bloodType: parsed.data.bloodType ?? "",
        heightCm: parsed.data.heightCm,
        weightKg: parsed.data.weightKg,
        allergies: parsed.data.allergies ?? "",
        emergencyContactName: parsed.data.emergencyContactName ?? "",
        emergencyContactPhone: parsed.data.emergencyContactPhone ?? "",
        primaryCareProvider: parsed.data.primaryCareProvider ?? "",
        notes: parsed.data.notes ?? "",
        dietDailyCalorieTarget: parsed.data.dietDailyCalorieTarget,
        dietPlanSummary: parsed.data.dietPlanSummary ?? "",
        exerciseWeeklyGoalMinutes: parsed.data.exerciseWeeklyGoalMinutes,
      },
      { upsert: true, new: true }
    );

    return NextResponse.json(toHealthProfileResponse(profile));
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to save profile",
      },
      { status: 500 }
    );
  }
}
