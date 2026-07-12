import {
  exchangeOAuthCode,
  fetchOAuthProfile,
  isOAuthProvider,
} from "@myapp/auth";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { attachSessionCookie, createSessionToken } from "@/lib/auth";
import { resolveOAuthCredentials } from "@/lib/oauth-credentials";
import { upsertOAuthUser } from "@/lib/users";

type Params = { params: Promise<{ provider: string }> };

const STATE_COOKIE = "oauth_state";

export async function GET(request: Request, { params }: Params) {
  const { provider: providerParam } = await params;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  if (!isOAuthProvider(providerParam)) {
    return NextResponse.redirect(`${appUrl}/login?error=unknown_provider`);
  }

  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const error = searchParams.get("error");
  const state = searchParams.get("state");

  if (error) {
    return NextResponse.redirect(
      `${appUrl}/login?error=${encodeURIComponent(error)}`
    );
  }

  if (!code) {
    return NextResponse.redirect(`${appUrl}/login?error=missing_code`);
  }

  const cookieStore = await cookies();
  const savedState = cookieStore.get(STATE_COOKIE)?.value;
  cookieStore.delete(STATE_COOKIE);

  if (!savedState || savedState !== state) {
    return NextResponse.redirect(`${appUrl}/login?error=invalid_state`);
  }

  try {
    const redirectUri = `${appUrl}/api/auth/${providerParam}/callback`;
    const credentials = await resolveOAuthCredentials(providerParam);
    if (!credentials) {
      throw new Error(`${providerParam} OAuth is not configured`);
    }

    const accessToken = await exchangeOAuthCode(
      providerParam,
      code,
      redirectUri,
      credentials
    );
    const profile = await fetchOAuthProfile(providerParam, accessToken);
    const user = await upsertOAuthUser(profile);

    const token = await createSessionToken(user._id.toString());
    const response = NextResponse.redirect(`${appUrl}/todos`);
    return attachSessionCookie(response, token);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "auth_failed";
    return NextResponse.redirect(
      `${appUrl}/login?error=${encodeURIComponent(msg)}`
    );
  }
}
