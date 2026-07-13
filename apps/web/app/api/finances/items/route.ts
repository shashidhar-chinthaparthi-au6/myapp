import { FinanceItem } from "@myapp/db";
import { connectDB } from "@myapp/db";
import {
  createFinanceItemSchema,
  financeItemTypeSchema,
} from "@myapp/shared";
import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { getOrCreateFinanceProfile } from "@/lib/finance-context";
import { toFinanceItemResponse, toFinanceOverview } from "@/lib/serializers";

export async function GET(request: Request) {
  try {
    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const typeParam = searchParams.get("type");
    const filter: Record<string, unknown> = { userId: user._id };

    if (typeParam) {
      const parsed = financeItemTypeSchema.safeParse(typeParam);
      if (!parsed.success) {
        return NextResponse.json({ error: "Invalid type" }, { status: 400 });
      }
      filter.type = parsed.data;
    }

    await connectDB();
    const profile = await getOrCreateFinanceProfile(user._id);
    const items = await FinanceItem.find(filter).sort({ createdAt: -1 });

    if (searchParams.get("overview") === "1") {
      return NextResponse.json(toFinanceOverview(profile, items));
    }

    return NextResponse.json(items.map(toFinanceItemResponse));
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to load items",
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
    const parsed = createFinanceItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    await connectDB();

    const data = parsed.data;
    const createPayload: Record<string, unknown> = {
      userId: user._id,
      type: data.type,
      name: data.name,
      amount: data.amount,
      notes: data.notes ?? "",
    };

    if (data.type === "debt") {
      createPayload.debtCategory =
        data.debtCategory === "personal" ? "personal" : "bank_emi";
      createPayload.initialAmount = data.amount;
      createPayload.amountPaid = 0;
      createPayload.paymentStatus = "active";
      createPayload.payments = [];
      if (data.interestRate != null) createPayload.interestRate = data.interestRate;
      if (data.monthlyPayment != null) {
        createPayload.monthlyPayment = data.monthlyPayment;
      }
      if (data.startDate) createPayload.startDate = data.startDate;
      if (data.endDate) createPayload.endDate = data.endDate;
    } else if (data.type === "monthly_expense") {
      // Fixed monthly bills: rent, utilities, maintenance, etc.
    } else if (data.type === "credit_card") {
      createPayload.initialAmount = data.amount;
      createPayload.amountPaid = 0;
      createPayload.paymentStatus = "active";
      createPayload.payments = [];
      if (data.creditLimit != null) createPayload.creditLimit = data.creditLimit;
      if (data.interestRate != null) createPayload.interestRate = data.interestRate;
      if (data.monthlyPayment != null) {
        createPayload.monthlyPayment = data.monthlyPayment;
      }
    } else {
      createPayload.investmentCategory = data.investmentCategory ?? "other";
      if (data.expectedReturn != null) {
        createPayload.expectedReturn = data.expectedReturn;
      }
      if (data.monthlyPayment != null) {
        createPayload.monthlyPayment = data.monthlyPayment;
      }
    }

    const item = await FinanceItem.create(createPayload);

    return NextResponse.json(toFinanceItemResponse(item), { status: 201 });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to create item",
      },
      { status: 500 }
    );
  }
}
