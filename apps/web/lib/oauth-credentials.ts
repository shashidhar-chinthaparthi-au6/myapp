import {
  getOAuthCredentialsFromEnv,
  OAUTH_PROVIDERS,
  type OAuthProvider,
} from "@myapp/auth";
import { connectDB, OAuthProviderConfig } from "@myapp/db";
import { decryptToken, encryptToken } from "@/lib/tokens";

export interface ResolvedOAuthCredentials {
  clientId: string;
  clientSecret: string;
  source: "database" | "environment";
}

export async function resolveOAuthCredentials(
  provider: OAuthProvider
): Promise<ResolvedOAuthCredentials | null> {
  await connectDB();

  const dbConfig = await OAuthProviderConfig.findOne({
    provider,
    enabled: true,
  }).select("+encryptedClientSecret");

  if (dbConfig?.clientId && dbConfig.encryptedClientSecret) {
    return {
      clientId: dbConfig.clientId,
      clientSecret: decryptToken(dbConfig.encryptedClientSecret),
      source: "database",
    };
  }

  const envCreds = getOAuthCredentialsFromEnv(provider);
  if (!envCreds) return null;

  return { ...envCreds, source: "environment" };
}

export async function listOAuthProviderSettings(appUrl: string) {
  await connectDB();

  const dbConfigs = await OAuthProviderConfig.find().select(
    "+encryptedClientSecret"
  );
  const byProvider = new Map(
    dbConfigs.map((config) => [config.provider, config])
  );

  return (Object.keys(OAUTH_PROVIDERS) as OAuthProvider[]).map((provider) => {
    const meta = OAUTH_PROVIDERS[provider];
    const dbConfig = byProvider.get(provider);
    const envCreds = getOAuthCredentialsFromEnv(provider);

    const clientId = dbConfig?.clientId ?? envCreds?.clientId ?? "";
    const hasSecret = Boolean(
      dbConfig?.encryptedClientSecret ?? envCreds?.clientSecret
    );
    const enabled = dbConfig ? dbConfig.enabled : Boolean(envCreds);
    const source: "database" | "environment" | "none" = dbConfig
      ? "database"
      : envCreds
        ? "environment"
        : "none";

    return {
      provider,
      name: meta.name,
      clientId,
      hasSecret,
      enabled,
      source,
      configured: Boolean(clientId && hasSecret && enabled),
      callbackUrl: `${appUrl}/api/auth/${provider}/callback`,
    };
  });
}

export async function upsertOAuthProviderSetting(input: {
  provider: OAuthProvider;
  clientId: string;
  clientSecret?: string;
  enabled?: boolean;
  updatedBy: string;
}) {
  await connectDB();

  const existing = await OAuthProviderConfig.findOne({
    provider: input.provider,
  }).select("+encryptedClientSecret");

  let encryptedClientSecret = existing?.encryptedClientSecret;

  if (input.clientSecret) {
    encryptedClientSecret = encryptToken(input.clientSecret);
  }

  if (!encryptedClientSecret) {
    const envCreds = getOAuthCredentialsFromEnv(input.provider);
    if (envCreds?.clientSecret) {
      encryptedClientSecret = encryptToken(envCreds.clientSecret);
    } else {
      throw new Error("Client secret is required");
    }
  }

  const doc = await OAuthProviderConfig.findOneAndUpdate(
    { provider: input.provider },
    {
      $set: {
        clientId: input.clientId,
        encryptedClientSecret,
        enabled: input.enabled ?? true,
        updatedBy: input.updatedBy,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  return doc;
}

export async function getConfiguredOAuthProviders(): Promise<OAuthProvider[]> {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const settings = await listOAuthProviderSettings(appUrl);
  return settings
    .filter((setting) => setting.configured)
    .map((setting) => setting.provider);
}
