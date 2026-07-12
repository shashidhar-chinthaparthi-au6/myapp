import { OAUTH_PROVIDERS } from "@myapp/auth";
import { upsertOAuthProviderSchema } from "@myapp/shared";
import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import {
  listOAuthProviderSettings,
  upsertOAuthProviderSetting,
} from "@/lib/oauth-credentials";

function appUrl() {
  return process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
}

export async function GET(request: Request) {
  try {
    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const settings = await listOAuthProviderSettings(appUrl());
    return NextResponse.json(settings);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load" },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = upsertOAuthProviderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    await upsertOAuthProviderSetting({
      ...parsed.data,
      updatedBy: user._id.toString(),
    });

    const settings = await listOAuthProviderSettings(appUrl());
    const setting = settings.find((item) => item.provider === parsed.data.provider);
    if (!setting) {
      return NextResponse.json({ error: "Provider not found" }, { status: 404 });
    }

    return NextResponse.json(setting);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to save" },
      { status: 500 }
    );
  }
}

export async function POST() {
  return NextResponse.json(
    {
      providers: Object.values(OAUTH_PROVIDERS).map((provider) => ({
        id: provider.id,
        name: provider.name,
      })),
    },
    { status: 405 }
  );
}
