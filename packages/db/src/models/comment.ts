import mongoose, { Schema, type InferSchemaType } from "mongoose";

const commentSchema = new Schema(
  {
    todoId: {
      type: Schema.Types.ObjectId,
      ref: "Todo",
      required: true,
      index: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    content: { type: String, required: true },
    authorName: { type: String, required: true },
  },
  { timestamps: true }
);

export type CommentDocument = InferSchemaType<typeof commentSchema> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export const Comment =
  mongoose.models.Comment ?? mongoose.model("Comment", commentSchema);
