import mongoose, { Schema, type InferSchemaType } from "mongoose";

const exerciseLogSchema = new Schema(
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
    caloriesBurned: { type: Number, min: 0 },
    loggedAt: { type: Date, required: true, index: true },
    notes: { type: String, default: "", maxlength: 1000 },
  },
  { timestamps: true }
);

exerciseLogSchema.index({ userId: 1, loggedAt: -1 });

export type ExerciseLogDocument = InferSchemaType<typeof exerciseLogSchema> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export const ExerciseLog =
  mongoose.models.ExerciseLog ??
  mongoose.model("ExerciseLog", exerciseLogSchema);
