import mongoose, { Schema, type InferSchemaType } from "mongoose";

const connectedRepoSchema = new Schema(
  {
    id: { type: Number, required: true },
    owner: { type: String, required: true },
    name: { type: String, required: true },
    fullName: { type: String, required: true },
    defaultBranch: { type: String, default: "main" },
    url: { type: String, required: true },
  },
  { _id: false }
);

const userSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true },
    name: { type: String },
    image: { type: String },
    githubId: { type: String, index: true, sparse: true },
    githubUsername: { type: String },
    githubTokenEncrypted: { type: String },
    vercelTokenEncrypted: { type: String },
    vercelProjectName: { type: String },
    connectedRepo: connectedRepoSchema,
  },
  { timestamps: true }
);

export type UserDocument = InferSchemaType<typeof userSchema> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export const User =
  mongoose.models.User ?? mongoose.model("User", userSchema);
