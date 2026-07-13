import mongoose, { Schema, type InferSchemaType } from "mongoose";

const healthAnalysisReportSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    wellnessScore: { type: Number, min: 0, max: 100 },
    summary: { type: String, maxlength: 500 },
    report: { type: Schema.Types.Mixed, required: true },
  },
  { timestamps: true }
);

healthAnalysisReportSchema.index({ userId: 1, createdAt: -1 });

export type HealthAnalysisReportDocument = InferSchemaType<
  typeof healthAnalysisReportSchema
> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export const HealthAnalysisReport =
  mongoose.models.HealthAnalysisReport ??
  mongoose.model("HealthAnalysisReport", healthAnalysisReportSchema);
