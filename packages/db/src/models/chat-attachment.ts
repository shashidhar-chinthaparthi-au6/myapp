import { Schema, model, models, type InferSchemaType, type Types } from "mongoose";

const chatAttachmentSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    feature: {
      type: String,
      enum: ["todos", "finances", "health"],
      default: "todos",
    },
    extractedText: { type: String, default: "" },
    data: { type: Buffer, select: false },
  },
  { timestamps: true }
);

chatAttachmentSchema.index({ userId: 1, createdAt: -1 });

export type ChatAttachmentDocument = InferSchemaType<typeof chatAttachmentSchema> & {
  _id: Types.ObjectId;
};

export const ChatAttachment =
  models.ChatAttachment ??
  model("ChatAttachment", chatAttachmentSchema);
