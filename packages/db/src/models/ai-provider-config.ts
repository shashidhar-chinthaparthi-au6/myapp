import mongoose, { Schema, type InferSchemaType } from "mongoose";

const aiProviderConfigSchema = new Schema(
  {
    provider: {
      type: String,
      enum: ["sarvam", "openai", "anthropic"],
      required: true,
      unique: true,
    },
    encryptedApiKey: { type: String, required: true, select: false },
    baseUrl: { type: String, default: "" },
    maxOutputTokens: { type: Number, min: 256, max: 128000 },
    enabled: { type: Boolean, default: true },
    notes: { type: String, default: "", maxlength: 2000 },
    availableModels: {
      type: [
        {
          id: { type: String, required: true },
          name: { type: String, required: true },
          contextWindow: { type: Number, default: 128000 },
        },
      ],
      default: [],
    },
    lastVerifiedAt: { type: Date },
    verificationMessage: { type: String, default: "" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

export type AIProviderConfigDocument = InferSchemaType<
  typeof aiProviderConfigSchema
> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export const AIProviderConfig =
  mongoose.models.AIProviderConfig ??
  mongoose.model("AIProviderConfig", aiProviderConfigSchema);
