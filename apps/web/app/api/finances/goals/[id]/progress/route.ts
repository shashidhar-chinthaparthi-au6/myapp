import { FinanceGoal } from "@myapp/db";
import { connectDB } from "@myapp/db";
import { recordFinanceGoalProgressSchema } from "@myapp/shared";
import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { toFinanceGoalResponse } from "@/lib/serializers";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const parsed = recordFinanceGoalProgressSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    await connectDB();
    const goal = await FinanceGoal.findOne({ _id: id, userId: user._id });
    if (!goal) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const { amount, note, status } = parsed.data;
    if (amount != null && amount > 0) {
      goal.currentAmount = (goal.currentAmount ?? 0) + amount;
    }

    if ((amount != null && amount > 0) || note?.trim()) {
      goal.progress.push({
        amount: amount && amount > 0 ? amount : undefined,
        note: note?.trim() ?? "",
        recordedAt: new Date(),
      });
    }

    if (status) {
      goal.status = status;
    } else if (
      goal.targetAmount != null &&
      goal.targetAmount > 0 &&
      goal.currentAmount >= goal.targetAmount
    ) {
      goal.status = "completed";
    }

    await goal.save();
    return NextResponse.json(toFinanceGoalResponse(goal));
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to record progress",
      },
      { status: 500 }
    );
  }
}
