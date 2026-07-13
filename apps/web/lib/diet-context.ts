import type {
  DietChatTurn,
  DietFood,
  DietMealLog,
  DietOverview,
  HealthProfile,
} from "@myapp/shared";
import {
  DietConversation as DietConversationModel,
  DietFood as DietFoodModel,
  DietMealLog as DietMealLogModel,
  HealthProfile as HealthProfileModel,
} from "@myapp/db";
import { connectDB } from "@myapp/db";
import type { UserDocument } from "@myapp/db";
import {
  buildDietDaySummary,
  toDietFoodResponse,
  toDietMealLogResponse,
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

function dayBounds(dateStr?: string) {
  const base = dateStr ? new Date(`${dateStr}T00:00:00.000Z`) : new Date();
  if (Number.isNaN(base.getTime())) {
    const now = new Date();
    return {
      date: now.toISOString().slice(0, 10),
      start: new Date(now.setHours(0, 0, 0, 0)),
      end: new Date(now.setHours(23, 59, 59, 999)),
    };
  }
  const start = new Date(base);
  start.setUTCHours(0, 0, 0, 0);
  const end = new Date(base);
  end.setUTCHours(23, 59, 59, 999);
  return { date: start.toISOString().slice(0, 10), start, end };
}

export async function loadDietOverview(
  userId: UserDocument["_id"],
  dateStr?: string
): Promise<DietOverview> {
  const profileDoc = await getOrCreateHealthProfile(userId);
  const { date, start, end } = dayBounds(dateStr);

  await connectDB();
  const [foods, meals, conversation] = await Promise.all([
    DietFoodModel.find({ userId }).sort({ name: 1 }),
    DietMealLogModel.find({
      userId,
      eatenAt: { $gte: start, $lte: end },
    }).sort({ eatenAt: -1 }),
    DietConversationModel.findOne({ userId }),
  ]);

  const profile = toHealthProfileResponse(profileDoc);
  const mealResponses = meals.map(toDietMealLogResponse);

  return {
    profile,
    foods: foods.map(toDietFoodResponse),
    meals: mealResponses,
    daySummary: buildDietDaySummary(profile, mealResponses, date),
    conversationMessageCount: conversation?.messages?.length ?? 0,
  };
}

export async function loadDietHistory(
  userId: UserDocument["_id"],
  limit = 365
): Promise<{ days: DietOverview["daySummary"][] }> {
  await connectDB();
  const profileDoc = await getOrCreateHealthProfile(userId);
  const profile = toHealthProfileResponse(profileDoc);
  const calorieTarget = profile.dietDailyCalorieTarget ?? 2000;

  const rows = await DietMealLogModel.aggregate<{
    _id: string;
    caloriesConsumed: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    mealCount: number;
  }>([
    { $match: { userId } },
    {
      $group: {
        _id: {
          $dateToString: { format: "%Y-%m-%d", date: "$eatenAt" },
        },
        caloriesConsumed: { $sum: "$calories" },
        proteinG: { $sum: { $ifNull: ["$proteinG", 0] } },
        carbsG: { $sum: { $ifNull: ["$carbsG", 0] } },
        fatG: { $sum: { $ifNull: ["$fatG", 0] } },
        mealCount: { $sum: 1 },
      },
    },
    { $sort: { _id: -1 } },
    { $limit: Math.min(Math.max(limit, 1), 730) },
  ]);

  return {
    days: rows.map((row) => ({
      date: row._id,
      calorieTarget,
      caloriesConsumed: row.caloriesConsumed,
      caloriesRemaining: Math.max(0, calorieTarget - row.caloriesConsumed),
      proteinG: Math.round(row.proteinG),
      carbsG: Math.round(row.carbsG),
      fatG: Math.round(row.fatG),
      mealCount: row.mealCount,
    })),
  };
}

export function formatDietContextForPrompt(input: {
  profile: HealthProfile;
  foods: DietFood[];
  meals: DietMealLog[];
  daySummary: DietOverview["daySummary"];
}) {
  const { profile, foods, meals, daySummary } = input;

  const foodLines = foods.length
    ? foods
        .map(
          (f) =>
            `- ${f.name}: ${f.caloriesPerServing} cal per ${f.servingSize || f.unit}` +
            (f.category ? ` [${f.category}]` : "") +
            (f.notes ? ` (${f.notes})` : "")
        )
        .join("\n")
    : "- None yet — help the user build their allowed foods list.";

  const mealLines = meals.length
    ? meals
        .map(
          (m) =>
            `- ${m.mealType}: ${m.name} — ${m.calories} cal` +
            (m.portionDescription ? ` (${m.portionDescription})` : "") +
            ` at ${new Date(m.eatenAt).toLocaleString()}`
        )
        .join("\n")
    : "- Nothing logged today yet.";

  return [
    `Daily calorie target: ${profile.dietDailyCalorieTarget} kcal`,
    profile.dietPlanSummary
      ? `Current agreed diet plan: ${profile.dietPlanSummary}`
      : "No formal diet plan saved yet — discuss and agree one in chat.",
    profile.weightKg != null ? `Weight: ${profile.weightKg} kg` : null,
    profile.heightCm != null ? `Height: ${profile.heightCm} cm` : null,
    profile.allergies ? `Allergies/restrictions: ${profile.allergies}` : null,
    "",
    `Today (${daySummary.date}): ${daySummary.caloriesConsumed} / ${daySummary.calorieTarget} kcal consumed (${daySummary.caloriesRemaining} remaining)`,
    `Macros today: protein ${daySummary.proteinG}g, carbs ${daySummary.carbsG}g, fat ${daySummary.fatG}g`,
    "",
    "Allowed foods (user can eat these):",
    foodLines,
    "",
    "Meals eaten today:",
    mealLines,
  ]
    .filter(Boolean)
    .join("\n");
}

export async function loadDietConversationMessages(
  userId: UserDocument["_id"]
): Promise<DietChatTurn[]> {
  await connectDB();
  const conversation = await DietConversationModel.findOne({ userId });
  if (!conversation?.messages?.length) return [];

  return conversation.messages.map(
    (message: {
      role: string;
      content: string;
      attachments?: unknown;
      suggestedFoods?: DietChatTurn["suggestedFoods"];
      dailyPlan?: DietChatTurn["dailyPlan"];
    }) => ({
      role: message.role as "user" | "assistant",
      content: message.content,
      attachments: message.attachments as DietChatTurn["attachments"],
      suggestedFoods: message.suggestedFoods,
      dailyPlan: message.dailyPlan,
    })
  );
}

export async function saveDietConversation(input: {
  userId: UserDocument["_id"];
  messages: DietChatTurn[];
}) {
  await connectDB();
  const storedMessages = input.messages.map((message) => ({
    role: message.role,
    content: message.content,
    attachments: message.attachments,
    suggestedFoods: message.suggestedFoods,
    dailyPlan: message.dailyPlan,
    createdAt: new Date(),
  }));

  await DietConversationModel.findOneAndUpdate(
    { userId: input.userId },
    { messages: storedMessages },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
}

export async function saveDietPlanSummary(
  userId: UserDocument["_id"],
  summary: string
) {
  await connectDB();
  await HealthProfileModel.findOneAndUpdate(
    { userId },
    { dietPlanSummary: summary },
    { upsert: true }
  );
}
