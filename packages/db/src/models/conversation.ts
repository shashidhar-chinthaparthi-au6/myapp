import mongoose, { Schema, type InferSchemaType } from "mongoose";

const messageSchema = new Schema(
  {
    role: {
      type: String,
      enum: ["user", "assistant", "system"],
      required: true,
    },
    content: { type: String, required: true },
  },
  { _id: false }
);

const conversationSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    title: { type: String, default: "New conversation" },
    presetId: { type: Schema.Types.ObjectId, ref: "AIPreset" },
    messages: [messageSchema],
  },
  { timestamps: true }
);

export type ConversationDocument = InferSchemaType<
  typeof conversationSchema
> & {
  _id: mongoose.Types.ObjectId;
};

export const Conversation =
  mongoose.models.Conversation ??
  mongoose.model("Conversation", conversationSchema);
