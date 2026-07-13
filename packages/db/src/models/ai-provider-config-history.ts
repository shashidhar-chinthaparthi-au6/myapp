import mongoose, { Schema, type InferSchemaType } from "mongoose";

const historySnapshotSchema = new Schema(
  {
    enabled: { type: Boolean },
    hasApiKey: { type: Boolean },
    apiKeyHint: { type: String, default: "" },
    baseUrl: { type: String, default: "" },
    maxOutputTokens: { type: Number },
    notes: { type: String, default: "" },
  },
  { _id: false }
);

const aiProviderConfigHistorySchema = new Schema(
  {
    provider: {
      type: String,
      enum: ["sarvam", "openai", "anthropic"],
      required: true,
      index: true,
    },
    action: {
      type: String,
      enum: [
        "created",
        "updated",
        "deleted",
        "enabled",
        "disabled",
        "key_changed",
        "verified",
      ],
      required: true,
    },
    summary: { type: String, required: true, maxlength: 500 },
    changedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    snapshot: { type: historySnapshotSchema, required: true },
    previousSnapshot: { type: historySnapshotSchema },
  },
  { timestamps: true }
);

aiProviderConfigHistorySchema.index({ provider: 1, createdAt: -1 });

export type AIProviderConfigHistoryDocument = InferSchemaType<
  typeof aiProviderConfigHistorySchema
> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export const AIProviderConfigHistory =
  mongoose.models.AIProviderConfigHistory ??
  mongoose.model("AIProviderConfigHistory", aiProviderConfigHistorySchema);
