import mongoose, { Schema, type InferSchemaType } from "mongoose";

const financeConversationSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    reportId: {
      type: Schema.Types.ObjectId,
      ref: "FinanceAnalysisReport",
      required: true,
      index: true,
    },
    messages: {
      type: [
        {
          role: { type: String, enum: ["user", "assistant"], required: true },
          content: { type: String, required: true, maxlength: 4000 },
          attachments: { type: Schema.Types.Mixed, default: undefined },
          monthlyPlan: { type: Schema.Types.Mixed, default: undefined },
          createdAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
  },
  { timestamps: true }
);

financeConversationSchema.index({ userId: 1, reportId: 1 }, { unique: true });

export type FinanceConversationDocument = InferSchemaType<
  typeof financeConversationSchema
> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export const FinanceConversation =
  mongoose.models.FinanceConversation ??
  mongoose.model("FinanceConversation", financeConversationSchema);
