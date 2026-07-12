import * as AuthSession from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";
import { getApiBaseUrl } from "./api";
import { createApiClient } from "@myapp/shared";
import { saveSession } from "./auth";

WebBrowser.maybeCompleteAuthSession();

export async function signInWithGitHub() {
  const clientId = process.env.EXPO_PUBLIC_GITHUB_CLIENT_ID;
  if (!clientId) {
    throw new Error("EXPO_PUBLIC_GITHUB_CLIENT_ID is not set");
  }

  const redirectUri = AuthSession.makeRedirectUri({ scheme: "myapp" });
  const appUrl = getApiBaseUrl();

  const authUrl =
    `https://github.com/login/oauth/authorize?` +
    new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      scope: "repo read:user user:email",
    });

  const result = await WebBrowser.openAuthSessionAsync(authUrl, redirectUri);

  if (result.type !== "success" || !result.url) {
    throw new Error("GitHub sign-in cancelled");
  }

  const url = new URL(result.url);
  const code = url.searchParams.get("code");
  if (!code) throw new Error("No auth code received");

  const api = createApiClient(appUrl);
  const { token, user } = await api.mobileAuth({ code });
  await saveSession(token, user);
  return user;
}
