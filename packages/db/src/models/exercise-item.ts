import mongoose, { Schema, type InferSchemaType } from "mongoose";

const exerciseItemSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    name: { type: String, required: true, maxlength: 200 },
    exerciseType: {
      type: String,
      enum: ["cardio", "strength", "flexibility", "sports", "other"],
      default: "other",
    },
    durationMinutes: { type: Number, min: 0 },
    frequency: { type: String, default: "", maxlength: 120 },
    caloriesBurnEstimate: { type: Number, min: 0 },
    notes: { type: String, default: "", maxlength: 1000 },
  },
  { timestamps: true }
);

export type ExerciseItemDocument = InferSchemaType<typeof exerciseItemSchema> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export const ExerciseItem =
  mongoose.models.ExerciseItem ??
  mongoose.model("ExerciseItem", exerciseItemSchema);
