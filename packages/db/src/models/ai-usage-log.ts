import mongoose, { Schema, type InferSchemaType } from "mongoose";

const aiUsageLogSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    provider: {
      type: String,
      enum: ["sarvam", "openai", "anthropic"],
      required: true,
      index: true,
    },
    model: { type: String, required: true },
    feature: {
      type: String,
      enum: ["todos", "finances", "health", "other"],
      required: true,
      index: true,
    },
    promptTokens: { type: Number, required: true, min: 0 },
    completionTokens: { type: Number, required: true, min: 0 },
    totalTokens: { type: Number, required: true, min: 0 },
    estimatedCostUsd: { type: Number, required: true, min: 0 },
    period: { type: String, required: true, index: true },
  },
  { timestamps: true }
);

aiUsageLogSchema.index({ userId: 1, period: 1, provider: 1 });

export type AIUsageLogDocument = InferSchemaType<typeof aiUsageLogSchema> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export const AIUsageLog =
  mongoose.models.AIUsageLog ??
  mongoose.model("AIUsageLog", aiUsageLogSchema);
