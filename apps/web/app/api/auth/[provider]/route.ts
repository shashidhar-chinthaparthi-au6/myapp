import { buildAuthorizeUrl, isOAuthProvider } from "@myapp/auth";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { resolveOAuthCredentials } from "@/lib/oauth-credentials";

type Params = { params: Promise<{ provider: string }> };

const STATE_COOKIE = "oauth_state";

export async function GET(_request: Request, { params }: Params) {
  const { provider: providerParam } = await params;

  if (!isOAuthProvider(providerParam)) {
    return NextResponse.json({ error: "Unknown provider" }, { status: 404 });
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const redirectUri = `${appUrl}/api/auth/${providerParam}/callback`;
  const state = crypto.randomUUID();

  try {
    const credentials = await resolveOAuthCredentials(providerParam);
    if (!credentials) {
      throw new Error(`${providerParam} OAuth is not configured`);
    }

    const url = buildAuthorizeUrl(
      providerParam,
      redirectUri,
      state,
      credentials
    );
    const cookieStore = await cookies();
    cookieStore.set(STATE_COOKIE, state, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 600,
    });
    return NextResponse.redirect(url);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "OAuth not configured";
    return NextResponse.redirect(
      `${appUrl}/login?error=${encodeURIComponent(msg)}`
    );
  }
}

export async function POST() {
  return NextResponse.json({ error: "Method not allowed" }, { status: 405 });
}
