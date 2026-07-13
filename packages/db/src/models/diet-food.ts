import mongoose, { Schema, type InferSchemaType } from "mongoose";

const dietFoodSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    name: { type: String, required: true, maxlength: 200 },
    category: { type: String, default: "other", maxlength: 80 },
    caloriesPerServing: { type: Number, required: true, min: 0 },
    servingSize: { type: String, default: "1 serving", maxlength: 80 },
    unit: { type: String, default: "serving", maxlength: 40 },
    proteinG: { type: Number, min: 0 },
    carbsG: { type: Number, min: 0 },
    fatG: { type: Number, min: 0 },
    notes: { type: String, default: "", maxlength: 1000 },
  },
  { timestamps: true }
);

dietFoodSchema.index({ userId: 1, name: 1 });

export type DietFoodDocument = InferSchemaType<typeof dietFoodSchema> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export const DietFood =
  mongoose.models.DietFood ?? mongoose.model("DietFood", dietFoodSchema);
