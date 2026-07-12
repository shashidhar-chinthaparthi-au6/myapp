import mongoose, { Schema, type InferSchemaType } from "mongoose";

const todoSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    title: { type: String, required: true },
    description: { type: String, default: "" },
    category: {
      type: String,
      enum: ["personal", "work"],
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ["todo", "in_progress", "done"],
      default: "todo",
      index: true,
    },
    agentConfigId: {
      type: Schema.Types.ObjectId,
      ref: "AIPreset",
    },
  },
  { timestamps: true }
);

export type TodoDocument = InferSchemaType<typeof todoSchema> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export const Todo =
  mongoose.models.Todo ?? mongoose.model("Todo", todoSchema);
