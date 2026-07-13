import mongoose, { Schema, type InferSchemaType } from "mongoose";

const dietConversationSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },
    messages: {
      type: [
        {
          role: { type: String, enum: ["user", "assistant"], required: true },
          content: { type: String, required: true, maxlength: 4000 },
          attachments: { type: Schema.Types.Mixed, default: undefined },
          suggestedFoods: { type: Schema.Types.Mixed, default: undefined },
          dailyPlan: { type: Schema.Types.Mixed, default: undefined },
          createdAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
  },
  { timestamps: true }
);

export type DietConversationDocument = InferSchemaType<
  typeof dietConversationSchema
> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export const DietConversation =
  mongoose.models.DietConversation ??
  mongoose.model("DietConversation", dietConversationSchema);
