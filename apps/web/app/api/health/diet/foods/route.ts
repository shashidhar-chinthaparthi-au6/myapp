import { DietFood } from "@myapp/db";
import { connectDB } from "@myapp/db";
import { createDietFoodSchema } from "@myapp/shared";
import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { toDietFoodResponse } from "@/lib/serializers";

export async function GET(request: Request) {
  try {
    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await connectDB();
    const foods = await DietFood.find({ userId: user._id }).sort({ name: 1 });
    return NextResponse.json(foods.map(toDietFoodResponse));
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load foods" },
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
    const parsed = createDietFoodSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    await connectDB();
    const food = await DietFood.create({
      userId: user._id,
      ...parsed.data,
      category: parsed.data.category ?? "other",
      servingSize: parsed.data.servingSize ?? "1 serving",
      unit: parsed.data.unit ?? "serving",
      notes: parsed.data.notes ?? "",
    });

    return NextResponse.json(toDietFoodResponse(food), { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to create food" },
      { status: 500 }
    );
  }
}
