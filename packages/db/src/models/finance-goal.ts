import mongoose, { Schema, type InferSchemaType } from "mongoose";

const financeGoalSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    title: { type: String, required: true, maxlength: 200 },
    description: { type: String, default: "", maxlength: 2000 },
    category: {
      type: String,
      enum: [
        "savings",
        "debt_payoff",
        "investment",
        "purchase",
        "emergency_fund",
        "travel",
        "retirement",
        "other",
      ],
      default: "other",
    },
    targetAmount: { type: Number, min: 0 },
    currentAmount: { type: Number, min: 0, default: 0 },
    currency: { type: String, default: "INR", maxlength: 8 },
    deadline: { type: String, maxlength: 10 },
    status: {
      type: String,
      enum: ["active", "completed", "paused", "cancelled"],
      default: "active",
      index: true,
    },
    sourceReportId: {
      type: Schema.Types.ObjectId,
      ref: "FinanceAnalysisReport",
    },
    progress: {
      type: [
        {
          amount: { type: Number, min: 0 },
          note: { type: String, default: "", maxlength: 500 },
          recordedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
  },
  { timestamps: true }
);

financeGoalSchema.index({ userId: 1, status: 1, createdAt: -1 });

export type FinanceGoalDocument = InferSchemaType<typeof financeGoalSchema> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export const FinanceGoal =
  mongoose.models.FinanceGoal ??
  mongoose.model("FinanceGoal", financeGoalSchema);
