import { AIPreset } from "@myapp/db";
import { connectDB } from "@myapp/db";
import { createPresetSchema, getOutputTokenLimit } from "@myapp/shared";
import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { assertProviderConfigured } from "@/lib/provider-config";
import { toPresetResponse } from "@/lib/serializers";

export async function GET(request: Request) {
  try {
    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    await connectDB();
    const presets = await AIPreset.find({ userId: user._id }).sort({
      createdAt: -1,
    });
    return NextResponse.json(presets.map(toPresetResponse));
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load presets" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = createPresetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const input = parsed.data;
    assertProviderConfigured(input.provider);

    if (input.isDefault) {
      await AIPreset.updateMany(
        { userId: user._id, category: input.category ?? "personal" },
        { $set: { isDefault: false } }
      );
    }

    const preset = await AIPreset.create({
      userId: user._id,
      ...input,
      maxTokens: input.maxTokens
        ? getOutputTokenLimit(input.model, input.maxTokens)
        : getOutputTokenLimit(input.model),
      isDefault: input.isDefault ?? false,
    });

    return NextResponse.json(toPresetResponse(preset), { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to create preset" },
      { status: 500 }
    );
  }
}
