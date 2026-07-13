import mongoose, { Schema, type InferSchemaType } from "mongoose";

const financeAnalysisReportSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    currency: { type: String, default: "INR", maxlength: 8 },
    healthScore: { type: Number, min: 0, max: 100 },
    summary: { type: String, maxlength: 500 },
    revisionNote: { type: String, maxlength: 500 },
    rootReportId: {
      type: Schema.Types.ObjectId,
      ref: "FinanceAnalysisReport",
      index: true,
    },
    parentReportId: {
      type: Schema.Types.ObjectId,
      ref: "FinanceAnalysisReport",
      index: true,
    },
    version: { type: Number, default: 1, min: 1 },
    report: { type: Schema.Types.Mixed, required: true },
  },
  { timestamps: true }
);

financeAnalysisReportSchema.index({ userId: 1, createdAt: -1 });
financeAnalysisReportSchema.index({ userId: 1, rootReportId: 1, version: 1 });

export type FinanceAnalysisReportDocument = InferSchemaType<
  typeof financeAnalysisReportSchema
> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export const FinanceAnalysisReport =
  mongoose.models.FinanceAnalysisReport ??
  mongoose.model("FinanceAnalysisReport", financeAnalysisReportSchema);
