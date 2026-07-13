import { HealthItem } from "@myapp/db";
import { connectDB } from "@myapp/db";
import {
  createHealthItemSchema,
  healthItemTypeSchema,
} from "@myapp/shared";
import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { getOrCreateHealthProfile } from "@/lib/health-context";
import { toHealthItemResponse, toHealthOverview } from "@/lib/serializers";

export async function GET(request: Request) {
  try {
    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const typeParam = searchParams.get("type");
    const filter: Record<string, unknown> = { userId: user._id };

    if (typeParam) {
      const parsed = healthItemTypeSchema.safeParse(typeParam);
      if (!parsed.success) {
        return NextResponse.json({ error: "Invalid type" }, { status: 400 });
      }
      filter.type = parsed.data;
    }

    await connectDB();
    const profile = await getOrCreateHealthProfile(user._id);
    const items = await HealthItem.find(filter).sort({ createdAt: -1 });

    if (searchParams.get("overview") === "1") {
      return NextResponse.json(toHealthOverview(profile, items));
    }

    return NextResponse.json(items.map(toHealthItemResponse));
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to load items",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = createHealthItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    await connectDB();
    const data = parsed.data;
    const item = await HealthItem.create({
      userId: user._id,
      ...data,
      notes: data.notes ?? "",
    });

    return NextResponse.json(toHealthItemResponse(item), { status: 201 });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to create item",
      },
      { status: 500 }
    );
  }
}
