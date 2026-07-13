import { DietMealLog } from "@myapp/db";
import { connectDB } from "@myapp/db";
import { createDietMealLogSchema } from "@myapp/shared";
import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { toDietMealLogResponse } from "@/lib/serializers";

export async function POST(request: Request) {
  try {
    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = createDietMealLogSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    await connectDB();
    const meal = await DietMealLog.create({
      userId: user._id,
      name: parsed.data.name,
      mealType: parsed.data.mealType ?? "snack",
      calories: parsed.data.calories,
      proteinG: parsed.data.proteinG,
      carbsG: parsed.data.carbsG,
      fatG: parsed.data.fatG,
      portionDescription: parsed.data.portionDescription ?? "",
      eatenAt: parsed.data.eatenAt ? new Date(parsed.data.eatenAt) : new Date(),
      source: parsed.data.source ?? "manual",
      attachmentId: parsed.data.attachmentId,
      notes: parsed.data.notes ?? "",
    });

    return NextResponse.json(toDietMealLogResponse(meal), { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to log meal" },
      { status: 500 }
    );
  }
}
