import mongoose, { Schema, type InferSchemaType } from "mongoose";

const dietMealLogSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    name: { type: String, required: true, maxlength: 200 },
    mealType: {
      type: String,
      enum: ["breakfast", "lunch", "dinner", "snack"],
      default: "snack",
      index: true,
    },
    calories: { type: Number, required: true, min: 0 },
    proteinG: { type: Number, min: 0 },
    carbsG: { type: Number, min: 0 },
    fatG: { type: Number, min: 0 },
    portionDescription: { type: String, default: "", maxlength: 200 },
    eatenAt: { type: Date, required: true, index: true },
    source: {
      type: String,
      enum: ["manual", "image_scan", "chat"],
      default: "manual",
    },
    attachmentId: {
      type: Schema.Types.ObjectId,
      ref: "ChatAttachment",
    },
    notes: { type: String, default: "", maxlength: 1000 },
  },
  { timestamps: true }
);

dietMealLogSchema.index({ userId: 1, eatenAt: -1 });

export type DietMealLogDocument = InferSchemaType<typeof dietMealLogSchema> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export const DietMealLog =
  mongoose.models.DietMealLog ??
  mongoose.model("DietMealLog", dietMealLogSchema);
