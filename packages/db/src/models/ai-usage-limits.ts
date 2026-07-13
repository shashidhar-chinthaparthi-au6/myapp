import mongoose, { Schema, type InferSchemaType } from "mongoose";

const providerLimitSchema = new Schema(
  {
    monthlyTokenLimit: { type: Number, required: true, min: 1000 },
    monthlyCostLimitUsd: { type: Number, min: 0 },
  },
  { _id: false }
);

const aiUsageLimitsSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },
    sarvam: { type: providerLimitSchema, required: true },
    openai: { type: providerLimitSchema, required: true },
    anthropic: { type: providerLimitSchema, required: true },
  },
  { timestamps: true }
);

export type AIUsageLimitsDocument = InferSchemaType<
  typeof aiUsageLimitsSchema
> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export const AIUsageLimits =
  mongoose.models.AIUsageLimits ??
  mongoose.model("AIUsageLimits", aiUsageLimitsSchema);
