import { OAUTH_PROVIDERS, type OAuthProvider } from "@myapp/auth";
import type { AuthProviderInfo } from "@myapp/shared";
import { NextResponse } from "next/server";
import { listOAuthProviderSettings } from "@/lib/oauth-credentials";

const OAUTH_ORDER: OAuthProvider[] = [
  "github",
  "google",
  "facebook",
  "instagram",
];

export async function GET() {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const settings = await listOAuthProviderSettings(appUrl);
  const byProvider = new Map(settings.map((s) => [s.provider, s]));

  const providers: AuthProviderInfo[] = [
    { id: "email", name: "Email & password", configured: true },
    ...OAUTH_ORDER.map((id) => {
      const setting = byProvider.get(id);
      return {
        id,
        name: OAUTH_PROVIDERS[id].name,
        configured: setting?.configured ?? false,
        clientId: setting?.configured ? setting.clientId : undefined,
      };
    }),
  ];

  return NextResponse.json(providers);
}
