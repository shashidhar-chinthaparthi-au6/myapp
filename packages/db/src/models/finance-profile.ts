import mongoose, { Schema, type InferSchemaType } from "mongoose";

const financeProfileSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },
    monthlySalary: { type: Number, default: 0, min: 0 },
    currency: { type: String, default: "INR", maxlength: 8 },
    salaryNotes: { type: String, default: "", maxlength: 2000 },
  },
  { timestamps: true }
);

export type FinanceProfileDocument = InferSchemaType<
  typeof financeProfileSchema
> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export const FinanceProfile =
  mongoose.models.FinanceProfile ??
  mongoose.model("FinanceProfile", financeProfileSchema);
