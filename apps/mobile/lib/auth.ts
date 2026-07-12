import AsyncStorage from "@react-native-async-storage/async-storage";
import { createApiClient } from "@myapp/shared";
import type { AuthUser } from "@myapp/shared";
import { getApiBaseUrl } from "./api";

const TOKEN_KEY = "myapp_token";
const USER_KEY = "myapp_user";

let cachedToken: string | null = null;

export async function getStoredToken(): Promise<string | null> {
  if (cachedToken) return cachedToken;
  cachedToken = await AsyncStorage.getItem(TOKEN_KEY);
  return cachedToken;
}

export async function getStoredUser(): Promise<AuthUser | null> {
  const raw = await AsyncStorage.getItem(USER_KEY);
  return raw ? (JSON.parse(raw) as AuthUser) : null;
}

export async function saveSession(token: string, user: AuthUser) {
  cachedToken = token;
  await AsyncStorage.setItem(TOKEN_KEY, token);
  await AsyncStorage.setItem(USER_KEY, JSON.stringify(user));
}

export async function clearSession() {
  cachedToken = null;
  await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY]);
}

export async function createAuthenticatedClient() {
  const token = await getStoredToken();
  return createApiClient(getApiBaseUrl(), token ?? undefined);
}
