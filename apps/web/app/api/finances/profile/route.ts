import { FinanceItem, FinanceProfile } from "@myapp/db";
import { connectDB } from "@myapp/db";
import { upsertFinanceProfileSchema } from "@myapp/shared";
import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { toFinanceProfileResponse } from "@/lib/serializers";

export async function GET(request: Request) {
  try {
    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await connectDB();
    let profile = await FinanceProfile.findOne({ userId: user._id });
    if (!profile) {
      profile = await FinanceProfile.create({ userId: user._id });
    }

    return NextResponse.json(toFinanceProfileResponse(profile));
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
    const parsed = upsertFinanceProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    await connectDB();
    const profile = await FinanceProfile.findOneAndUpdate(
      { userId: user._id },
      {
        monthlySalary: parsed.data.monthlySalary,
        currency: parsed.data.currency,
        salaryNotes: parsed.data.salaryNotes ?? "",
      },
      { upsert: true, new: true }
    );

    return NextResponse.json(toFinanceProfileResponse(profile));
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
