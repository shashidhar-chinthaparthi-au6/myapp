import mongoose, { Schema, type InferSchemaType } from "mongoose";

const healthProfileSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },
    dateOfBirth: { type: String, default: "", maxlength: 10 },
    bloodType: { type: String, default: "", maxlength: 8 },
    heightCm: { type: Number, min: 0 },
    weightKg: { type: Number, min: 0 },
    allergies: { type: String, default: "", maxlength: 2000 },
    emergencyContactName: { type: String, default: "", maxlength: 120 },
    emergencyContactPhone: { type: String, default: "", maxlength: 40 },
    primaryCareProvider: { type: String, default: "", maxlength: 200 },
    notes: { type: String, default: "", maxlength: 2000 },
    dietDailyCalorieTarget: { type: Number, min: 0, default: 2000 },
    dietPlanSummary: { type: String, default: "", maxlength: 2000 },
    exerciseWeeklyGoalMinutes: { type: Number, min: 0, default: 150 },
  },
  { timestamps: true }
);

export type HealthProfileDocument = InferSchemaType<
  typeof healthProfileSchema
> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export const HealthProfile =
  mongoose.models.HealthProfile ??
  mongoose.model("HealthProfile", healthProfileSchema);
