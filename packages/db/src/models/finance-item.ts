import mongoose, { Schema, type InferSchemaType } from "mongoose";

const financeItemSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ["debt", "investment", "monthly_expense", "credit_card"],
      required: true,
      index: true,
    },
    investmentCategory: {
      type: String,
      enum: ["insurance", "sip", "other"],
      default: "other",
    },
    debtCategory: {
      type: String,
      enum: ["bank_emi", "personal"],
    },
    name: { type: String, required: true, maxlength: 200 },
    amount: { type: Number, required: true, min: 0 },
    initialAmount: { type: Number, min: 0 },
    amountPaid: { type: Number, min: 0, default: 0 },
    paymentStatus: {
      type: String,
      enum: ["active", "partially_paid", "fully_paid"],
      default: "active",
    },
    payments: {
      type: [
        {
          amount: { type: Number, required: true, min: 0 },
          paidAt: { type: Date, default: Date.now },
          note: { type: String, default: "", maxlength: 500 },
          kind: { type: String, enum: ["partial", "full"], required: true },
        },
      ],
      default: [],
    },
    interestRate: { type: Number, min: 0, max: 100 },
    creditLimit: { type: Number, min: 0 },
    monthlyPayment: { type: Number, min: 0 },
    startDate: { type: String, maxlength: 10 },
    endDate: { type: String, maxlength: 10 },
    expectedReturn: { type: Number, min: 0, max: 100 },
    notes: { type: String, default: "", maxlength: 2000 },
  },
  { timestamps: true }
);

export type FinanceItemDocument = InferSchemaType<typeof financeItemSchema> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

// Next.js dev hot-reload keeps the first registered schema; clear stale model
// when enum values change (e.g. adding monthly_expense).
if (mongoose.models.FinanceItem) {
  delete mongoose.models.FinanceItem;
}

export const FinanceItem = mongoose.model("FinanceItem", financeItemSchema);
