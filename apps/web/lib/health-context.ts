import type { HealthItem, HealthProfile, HealthSummary } from "@myapp/shared";
import {
  HealthItem as HealthItemModel,
  HealthProfile as HealthProfileModel,
} from "@myapp/db";
import { connectDB } from "@myapp/db";
import type { UserDocument } from "@myapp/db";
import {
  buildHealthSummary,
  toHealthItemResponse,
  toHealthProfileResponse,
} from "./serializers";

export async function getOrCreateHealthProfile(userId: UserDocument["_id"]) {
  await connectDB();
  let profile = await HealthProfileModel.findOne({ userId });
  if (!profile) {
    profile = await HealthProfileModel.create({ userId });
  }
  return profile;
}

export async function loadHealthContext(userId: UserDocument["_id"]) {
  const profile = await getOrCreateHealthProfile(userId);
  const items = await HealthItemModel.find({ userId }).sort({ createdAt: -1 });
  const profileResponse = toHealthProfileResponse(profile);
  const itemResponses = items.map(toHealthItemResponse);
  const summary = buildHealthSummary(profileResponse, itemResponses);
  return { profile: profileResponse, items: itemResponses, summary };
}

export function formatHealthContextForPrompt(input: {
  profile: HealthProfile;
  items: HealthItem[];
  summary: HealthSummary;
}) {
  const { profile, items, summary } = input;
  const medications = items.filter((i) => i.type === "medication");
  const appointments = items.filter((i) => i.type === "appointment");
  const vitals = items.filter((i) => i.type === "vital");
  const conditions = items.filter((i) => i.type === "condition");
  const insurance = items.filter((i) => i.type === "insurance");

  const formatMedication = (m: HealthItem) =>
    `- ${m.name}${m.dosage ? ` ${m.dosage}` : ""}` +
    (m.frequency ? `, ${m.frequency}` : "") +
    (m.medicationStatus ? ` [${m.medicationStatus}]` : "") +
    (m.prescriber ? `, prescriber: ${m.prescriber}` : "") +
    (m.notes ? ` (${m.notes})` : "");

  const formatAppointment = (a: HealthItem) =>
    `- ${a.name}` +
    (a.provider ? ` with ${a.provider}` : "") +
    (a.scheduledAt ? ` on ${a.scheduledAt}` : "") +
    (a.location ? ` at ${a.location}` : "") +
    (a.appointmentStatus ? ` [${a.appointmentStatus}]` : "") +
    (a.notes ? ` (${a.notes})` : "");

  const formatVital = (v: HealthItem) => {
    const reading =
      v.vitalType === "blood_pressure" && v.value != null && v.valueSecondary != null
        ? `${v.value}/${v.valueSecondary} ${v.unit || "mmHg"}`
        : v.value != null
          ? `${v.value}${v.unit ? ` ${v.unit}` : ""}`
          : "";
    return (
      `- ${v.name}${v.vitalType ? ` (${v.vitalType.replace(/_/g, " ")})` : ""}` +
      (reading ? `: ${reading}` : "") +
      (v.recordedAt ? ` on ${v.recordedAt}` : "") +
      (v.notes ? ` (${v.notes})` : "")
    );
  };

  const formatCondition = (c: HealthItem) =>
    `- ${c.name}` +
    (c.conditionStatus ? ` [${c.conditionStatus}]` : "") +
    (c.diagnosedDate ? `, since ${c.diagnosedDate}` : "") +
    (c.provider ? `, provider: ${c.provider}` : "") +
    (c.notes ? ` (${c.notes})` : "");

  const formatInsurance = (i: HealthItem) =>
    `- ${i.name}` +
    (i.insuranceType ? ` (${i.insuranceType})` : "") +
    (i.carrier ? `, ${i.carrier}` : "") +
    (i.policyNumber ? ` #${i.policyNumber}` : "") +
    (i.deductible != null ? `, deductible ${i.deductible}` : "") +
    (i.copay != null ? `, copay ${i.copay}` : "") +
    (i.renewalDate ? `, renews ${i.renewalDate}` : "") +
    (i.notes ? ` (${i.notes})` : "");

  const lines = [
    profile.dateOfBirth ? `Date of birth: ${profile.dateOfBirth}` : null,
    profile.bloodType ? `Blood type: ${profile.bloodType}` : null,
    profile.heightCm != null ? `Height: ${profile.heightCm} cm` : null,
    profile.weightKg != null ? `Weight: ${profile.weightKg} kg` : null,
    profile.allergies ? `Allergies: ${profile.allergies}` : null,
    profile.primaryCareProvider
      ? `Primary care: ${profile.primaryCareProvider}`
      : null,
    profile.emergencyContactName
      ? `Emergency contact: ${profile.emergencyContactName}${profile.emergencyContactPhone ? ` (${profile.emergencyContactPhone})` : ""}`
      : null,
    profile.notes ? `Profile notes: ${profile.notes}` : null,
    "",
    `Active medications: ${summary.activeMedicationCount} of ${summary.medicationCount}`,
    `Upcoming appointments (next 30 days): ${summary.upcomingAppointmentCount}`,
    `Active conditions: ${summary.activeConditionCount} of ${summary.conditionCount}`,
    `Insurance plans on file: ${summary.insuranceCount}`,
    summary.latestWeightKg != null
      ? `Latest weight: ${summary.latestWeightKg} kg`
      : null,
    summary.latestSystolic != null && summary.latestDiastolic != null
      ? `Latest BP: ${summary.latestSystolic}/${summary.latestDiastolic} mmHg`
      : null,
    "",
    "Medications:",
    medications.length
      ? medications.map(formatMedication).join("\n")
      : "- None recorded",
    "",
    "Appointments:",
    appointments.length
      ? appointments.map(formatAppointment).join("\n")
      : "- None recorded",
    "",
    "Recent vitals:",
    vitals.length ? vitals.map(formatVital).join("\n") : "- None recorded",
    "",
    "Conditions:",
    conditions.length
      ? conditions.map(formatCondition).join("\n")
      : "- None recorded",
    "",
    "Insurance:",
    insurance.length
      ? insurance.map(formatInsurance).join("\n")
      : "- None recorded",
  ];

  return lines.filter(Boolean).join("\n");
}

export function formatHealthReportContext(
  report: Record<string, unknown>,
  summary?: string,
  wellnessScore?: number
) {
  const parts = [
    summary ? `Summary: ${summary}` : null,
    wellnessScore != null ? `Wellness score: ${wellnessScore}/100` : null,
    typeof report.message === "string" ? `Overview: ${report.message}` : null,
    Array.isArray(report.priorities) && report.priorities.length
      ? `Priorities: ${(report.priorities as string[]).join("; ")}`
      : null,
    Array.isArray(report.actionItems) && report.actionItems.length
      ? `Action items: ${(report.actionItems as string[]).join("; ")}`
      : null,
  ].filter(Boolean);
  return parts.join("\n");
}
