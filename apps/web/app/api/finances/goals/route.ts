import { FinanceGoal } from "@myapp/db";
import { connectDB } from "@myapp/db";
import {
  createFinanceGoalSchema,
  financeGoalStatusSchema,
} from "@myapp/shared";
import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { getOrCreateFinanceProfile } from "@/lib/finance-context";
import { toFinanceGoalResponse } from "@/lib/serializers";

export async function GET(request: Request) {
  try {
    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const statusParam = searchParams.get("status");
    const filter: Record<string, unknown> = { userId: user._id };

    if (statusParam) {
      const parsed = financeGoalStatusSchema.safeParse(statusParam);
      if (!parsed.success) {
        return NextResponse.json({ error: "Invalid status" }, { status: 400 });
      }
      filter.status = parsed.data;
    }

    await connectDB();
    const goals = await FinanceGoal.find(filter).sort({ createdAt: -1 });
    return NextResponse.json(goals.map(toFinanceGoalResponse));
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to load goals",
      },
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
    const parsed = createFinanceGoalSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    await connectDB();
    const profile = await getOrCreateFinanceProfile(user._id);
    const data = parsed.data;

    const goal = await FinanceGoal.create({
      userId: user._id,
      title: data.title,
      description: data.description ?? "",
      category: data.category ?? "other",
      targetAmount: data.targetAmount,
      currentAmount: data.currentAmount ?? 0,
      currency: data.currency ?? profile.currency ?? "INR",
      deadline: data.deadline,
      status: data.status ?? "active",
      sourceReportId: data.sourceReportId,
      progress: [],
    });

    return NextResponse.json(toFinanceGoalResponse(goal), { status: 201 });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to create goal",
      },
      { status: 500 }
    );
  }
}
