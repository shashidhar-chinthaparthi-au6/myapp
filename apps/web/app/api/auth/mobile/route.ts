import {
  exchangeOAuthCode,
  fetchOAuthProfile,
  isOAuthProvider,
} from "@myapp/auth";
import { mobileAuthSchema } from "@myapp/shared";
import { NextResponse } from "next/server";
import { createSessionToken, toAuthUser } from "@/lib/auth";
import { resolveOAuthCredentials } from "@/lib/oauth-credentials";
import { upsertOAuthUser } from "@/lib/users";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = mobileAuthSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid input" }, { status: 400 });
    }

    const { code, provider, redirectUri } = parsed.data;
    if (!isOAuthProvider(provider)) {
      return NextResponse.json({ error: "Unknown provider" }, { status: 400 });
    }

    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
    const callbackUri =
      redirectUri ?? `${appUrl}/api/auth/${provider}/callback`;

    const credentials = await resolveOAuthCredentials(provider);
    if (!credentials) {
      return NextResponse.json(
        { error: `${provider} OAuth is not configured` },
        { status: 400 }
      );
    }

    const accessToken = await exchangeOAuthCode(
      provider,
      code,
      callbackUri,
      credentials
    );
    const profile = await fetchOAuthProfile(provider, accessToken);
    const user = await upsertOAuthUser(profile);
    const token = await createSessionToken(user._id.toString());

    return NextResponse.json({
      token,
      user: toAuthUser(user),
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Auth failed" },
      { status: 500 }
    );
  }
}
