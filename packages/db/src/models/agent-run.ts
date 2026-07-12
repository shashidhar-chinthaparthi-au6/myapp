import mongoose, { Schema, type InferSchemaType } from "mongoose";

const plannedFileSchema = new Schema(
  {
    path: { type: String, required: true },
    content: { type: String, required: true },
  },
  { _id: false }
);

const agentRunSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    conversationId: {
      type: Schema.Types.ObjectId,
      ref: "Conversation",
    },
    prompt: { type: String, required: true },
    status: {
      type: String,
      enum: [
        "pending",
        "running",
        "completed",
        "failed",
        "awaiting_approval",
        "rejected",
      ],
      default: "pending",
    },
    repoUrl: { type: String },
    repoFullName: { type: String },
    branch: { type: String },
    commitSha: { type: String },
    commitMessage: { type: String },
    diffSummary: { type: String },
    diffContent: { type: String },
    plannedFiles: [plannedFileSchema],
    deployUrl: { type: String },
    logs: [{ type: String }],
    error: { type: String },
    approvedAt: { type: Date },
  },
  { timestamps: true }
);

export type AgentRunDocument = InferSchemaType<typeof agentRunSchema> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export const AgentRun =
  mongoose.models.AgentRun ?? mongoose.model("AgentRun", agentRunSchema);
