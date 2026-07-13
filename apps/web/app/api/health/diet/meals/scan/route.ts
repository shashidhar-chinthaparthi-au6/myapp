import { scanFoodImageSchema } from "@myapp/shared";
import { NextResponse } from "next/server";
import "@/lib/ai-credentials";
import { getAuthUser } from "@/lib/auth";
import { scanFoodImage } from "@/lib/diet-assistant";
import { usageLimitResponse } from "@/lib/usage-errors";

export async function POST(request: Request) {
  try {
    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = scanFoodImageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const result = await scanFoodImage({
      user,
      attachmentId: parsed.data.attachmentId,
      mealType: parsed.data.mealType,
      eatenAt: parsed.data.eatenAt,
      notes: parsed.data.notes,
    });

    return NextResponse.json(result);
  } catch (error) {
    const limited = usageLimitResponse(error);
    if (limited) return limited;
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Food scan failed" },
      { status: 500 }
    );
  }
}
