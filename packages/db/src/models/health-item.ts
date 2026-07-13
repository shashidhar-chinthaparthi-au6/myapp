import mongoose, { Schema, type InferSchemaType } from "mongoose";

const healthItemSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ["medication", "appointment", "vital", "condition", "insurance"],
      required: true,
      index: true,
    },
    name: { type: String, required: true, maxlength: 200 },
    notes: { type: String, default: "", maxlength: 2000 },
    medicationType: {
      type: String,
      enum: ["prescription", "otc", "supplement"],
    },
    dosage: { type: String, default: "", maxlength: 120 },
    frequency: { type: String, default: "", maxlength: 120 },
    prescriber: { type: String, default: "", maxlength: 200 },
    medicationStatus: {
      type: String,
      enum: ["active", "paused", "discontinued"],
      default: "active",
    },
    provider: { type: String, default: "", maxlength: 200 },
    scheduledAt: { type: String, maxlength: 30 },
    location: { type: String, default: "", maxlength: 300 },
    appointmentStatus: {
      type: String,
      enum: ["scheduled", "completed", "cancelled"],
      default: "scheduled",
    },
    vitalType: {
      type: String,
      enum: [
        "blood_pressure",
        "heart_rate",
        "weight",
        "glucose",
        "sleep",
        "steps",
        "other",
      ],
    },
    value: { type: Number },
    valueSecondary: { type: Number },
    unit: { type: String, default: "", maxlength: 32 },
    recordedAt: { type: String, maxlength: 30 },
    conditionStatus: {
      type: String,
      enum: ["active", "resolved", "monitoring"],
      default: "active",
    },
    diagnosedDate: { type: String, maxlength: 10 },
    insuranceType: {
      type: String,
      enum: ["health", "dental", "vision", "life"],
    },
    carrier: { type: String, default: "", maxlength: 200 },
    policyNumber: { type: String, default: "", maxlength: 120 },
    deductible: { type: Number, min: 0 },
    copay: { type: Number, min: 0 },
    renewalDate: { type: String, maxlength: 10 },
  },
  { timestamps: true }
);

export type HealthItemDocument = InferSchemaType<typeof healthItemSchema> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

if (mongoose.models.HealthItem) {
  delete mongoose.models.HealthItem;
}

export const HealthItem = mongoose.model("HealthItem", healthItemSchema);
