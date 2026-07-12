import mongoose, { Schema, type InferSchemaType } from "mongoose";

const userSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true },
    name: { type: String },
    image: { type: String },
    passwordHash: { type: String, select: false },
    githubId: { type: String, index: true, sparse: true },
    githubUsername: { type: String },
    googleId: { type: String, index: true, sparse: true },
    facebookId: { type: String, index: true, sparse: true },
    instagramId: { type: String, index: true, sparse: true },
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
