import mongoose, { Schema, type InferSchemaType } from "mongoose";

const aiPresetSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    name: { type: String, required: true },
    provider: {
      type: String,
      enum: ["sarvam", "openai", "anthropic"],
      required: true,
    },
    model: { type: String, required: true },
    temperature: { type: Number, default: 0.5 },
    maxTokens: { type: Number },
    reasoningEffort: {
      type: String,
      enum: ["low", "medium", "high"],
    },
    isDefault: { type: Boolean, default: false },
    category: {
      type: String,
      enum: ["personal", "work", "finances", "health"],
      required: true,
      default: "personal",
    },
    systemPrompt: { type: String, default: "" },
  },
  { timestamps: true }
);

export type AIPresetDocument = InferSchemaType<typeof aiPresetSchema> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export const AIPreset =
  mongoose.models.AIPreset ?? mongoose.model("AIPreset", aiPresetSchema);
