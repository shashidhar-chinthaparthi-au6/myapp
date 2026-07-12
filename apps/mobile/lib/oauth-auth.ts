import * as AuthSession from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";
import { getApiBaseUrl } from "./api";
import { createApiClient } from "@myapp/shared";
import type { OAuthProviderId } from "@myapp/shared";
import { saveSession } from "./auth";

WebBrowser.maybeCompleteAuthSession();

const OAUTH_URLS: Record<
  OAuthProviderId,
  { authorize: string; scopes: string }
> = {
  github: {
    authorize: "https://github.com/login/oauth/authorize",
    scopes: "read:user user:email",
  },
  google: {
    authorize: "https://accounts.google.com/o/oauth2/v2/auth",
    scopes: "openid email profile",
  },
  facebook: {
    authorize: "https://www.facebook.com/v21.0/dialog/oauth",
    scopes: "email,public_profile",
  },
  instagram: {
    authorize: "https://api.instagram.com/oauth/authorize",
    scopes: "user_profile,user_media",
  },
};

export async function signInWithOAuth(provider: OAuthProviderId) {
  const appUrl = getApiBaseUrl();
  const api = createApiClient(appUrl);
  const providers = await api.getAuthProviders();
  const configured = providers.find((item) => item.id === provider);

  if (!configured?.configured || !configured.clientId) {
    throw new Error(`${provider} OAuth is not configured`);
  }

  const clientId = configured.clientId;
  const redirectUri = AuthSession.makeRedirectUri({ scheme: "myapp" });
  const { authorize, scopes } = OAUTH_URLS[provider];

  const params: Record<string, string> = {
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: scopes,
  };

  if (provider === "google") {
    params.access_type = "online";
    params.prompt = "select_account";
  }

  const authUrl = `${authorize}?${new URLSearchParams(params)}`;
  const result = await WebBrowser.openAuthSessionAsync(authUrl, redirectUri);

  if (result.type !== "success" || !result.url) {
    throw new Error(`${provider} sign-in cancelled`);
  }

  const url = new URL(result.url);
  const code = url.searchParams.get("code");
  if (!code) throw new Error("No auth code received");

  const { token, user } = await api.mobileAuth({
    code,
    provider,
    redirectUri,
  });
  await saveSession(token, user);
  return user;
}

/** @deprecated Use signInWithOAuth("github") */
export async function signInWithGitHub() {
  return signInWithOAuth("github");
}
