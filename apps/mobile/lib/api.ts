import Constants from "expo-constants";

const fallback = "http://localhost:3000";

export function getApiBaseUrl() {
  return (
    process.env.EXPO_PUBLIC_API_URL ??
    Constants.expoConfig?.extra?.apiUrl ??
    fallback
  );
}
