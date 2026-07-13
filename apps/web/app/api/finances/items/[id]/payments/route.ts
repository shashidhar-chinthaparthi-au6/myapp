import { FinanceItem } from "@myapp/db";
import { connectDB } from "@myapp/db";
import { recordDebtPaymentSchema } from "@myapp/shared";
import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { toFinanceItemResponse } from "@/lib/serializers";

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
    const parsed = recordDebtPaymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    await connectDB();
    const item = await FinanceItem.findOne({ _id: id, userId: user._id });
    if (!item) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    if (item.type !== "debt" && item.type !== "credit_card") {
      return NextResponse.json(
        { error: "Payments can only be recorded for debts and credit cards" },
        { status: 400 }
      );
    }
    if (item.paymentStatus === "fully_paid" || item.amount <= 0) {
      return NextResponse.json(
        { error: "This balance is already fully paid" },
        { status: 400 }
      );
    }

    const { kind, note, paidAt } = parsed.data;
    let paymentAmount = parsed.data.amount ?? 0;

    if (kind === "full") {
      paymentAmount = item.amount;
    } else {
      if (paymentAmount <= 0) {
        return NextResponse.json(
          { error: "Enter a payment amount greater than zero" },
          { status: 400 }
        );
      }
      if (paymentAmount > item.amount) {
        return NextResponse.json(
          { error: "Payment cannot exceed the outstanding balance" },
          { status: 400 }
        );
      }
    }

    const paidAtDate = paidAt ? new Date(`${paidAt}T12:00:00.000Z`) : new Date();
    const newOutstanding = Math.max(0, item.amount - paymentAmount);
    const paymentKind = newOutstanding === 0 ? "full" : kind;

    item.payments.push({
      amount: paymentAmount,
      paidAt: paidAtDate,
      note: note ?? "",
      kind: paymentKind,
    });
    item.amount = newOutstanding;
    item.amountPaid = (item.amountPaid ?? 0) + paymentAmount;
    item.paymentStatus = newOutstanding === 0 ? "fully_paid" : "partially_paid";
    if (item.initialAmount == null) {
      item.initialAmount = item.amount + item.amountPaid;
    }

    await item.save();

    return NextResponse.json(toFinanceItemResponse(item));
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to record payment",
      },
      { status: 500 }
    );
  }
}
