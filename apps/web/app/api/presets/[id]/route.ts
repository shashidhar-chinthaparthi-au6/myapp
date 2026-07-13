import { AIPreset } from "@myapp/db";
import { getOutputTokenLimit, updatePresetSchema } from "@myapp/shared";
import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { assertProviderConfigured } from "@/lib/provider-config";
import { toPresetResponse } from "@/lib/serializers";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const body = await request.json();
    const parsed = updatePresetSchema.safeParse(body);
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

    if (input.provider) {
      assertProviderConfigured(input.provider);
    }

    const existing = await AIPreset.findOne({ _id: id, userId: user._id });
    if (!existing) {
      return NextResponse.json({ error: "Preset not found" }, { status: 404 });
    }

    const model = input.model ?? existing.model;
    if (input.maxTokens !== undefined) {
      input.maxTokens = getOutputTokenLimit(model, input.maxTokens);
    }

    if (input.isDefault) {
      const category = input.category ?? existing.category ?? "personal";
      await AIPreset.updateMany(
        { userId: user._id, category },
        { $set: { isDefault: false } }
      );
    }

    const preset = await AIPreset.findOneAndUpdate(
      { _id: id, userId: user._id },
      { $set: input },
      { new: true }
    );

    if (!preset) {
      return NextResponse.json({ error: "Preset not found" }, { status: 404 });
    }

    return NextResponse.json(toPresetResponse(preset));
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to update preset" },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const user = await getAuthUser(_request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const result = await AIPreset.deleteOne({ _id: id, userId: user._id });
    if (result.deletedCount === 0) {
      return NextResponse.json({ error: "Preset not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to delete preset" },
      { status: 500 }
    );
  }
}
