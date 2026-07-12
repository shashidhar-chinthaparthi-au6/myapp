import mongoose, { Schema, type InferSchemaType } from "mongoose";

const oauthProviderConfigSchema = new Schema(
  {
    provider: {
      type: String,
      enum: ["google", "github", "facebook", "instagram"],
      required: true,
      unique: true,
    },
    clientId: { type: String, required: true },
    encryptedClientSecret: { type: String, required: true, select: false },
    enabled: { type: Boolean, default: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

export type OAuthProviderConfigDocument = InferSchemaType<
  typeof oauthProviderConfigSchema
> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export const OAuthProviderConfig =
  mongoose.models.OAuthProviderConfig ??
  mongoose.model("OAuthProviderConfig", oauthProviderConfigSchema);
