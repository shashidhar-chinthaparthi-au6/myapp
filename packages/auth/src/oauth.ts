export type OAuthProvider = "google" | "github" | "facebook" | "instagram";

export interface OAuthProfile {
  provider: OAuthProvider;
  providerId: string;
  email: string;
  name?: string;
  image?: string;
  username?: string;
  accessToken?: string;
}

export interface OAuthProviderConfig {
  id: OAuthProvider;
  name: string;
  clientIdEnv: string;
  clientSecretEnv: string;
  authorizeUrl: string;
  tokenUrl: string;
  scopes: string[];
  /** Use Instagram token endpoint instead of tokenUrl when set */
  instagramToken?: boolean;
}

export const OAUTH_PROVIDERS: Record<OAuthProvider, OAuthProviderConfig> = {
  google: {
    id: "google",
    name: "Google",
    clientIdEnv: "GOOGLE_CLIENT_ID",
    clientSecretEnv: "GOOGLE_CLIENT_SECRET",
    authorizeUrl: "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: "https://oauth2.googleapis.com/token",
    scopes: ["openid", "email", "profile"],
  },
  github: {
    id: "github",
    name: "GitHub",
    clientIdEnv: "GITHUB_CLIENT_ID",
    clientSecretEnv: "GITHUB_CLIENT_SECRET",
    authorizeUrl: "https://github.com/login/oauth/authorize",
    tokenUrl: "https://github.com/login/oauth/access_token",
    scopes: ["read:user", "user:email"],
  },
  facebook: {
    id: "facebook",
    name: "Facebook",
    clientIdEnv: "FACEBOOK_CLIENT_ID",
    clientSecretEnv: "FACEBOOK_CLIENT_SECRET",
    authorizeUrl: "https://www.facebook.com/v21.0/dialog/oauth",
    tokenUrl: "https://graph.facebook.com/v21.0/oauth/access_token",
    scopes: ["email", "public_profile"],
  },
  instagram: {
    id: "instagram",
    name: "Instagram",
    clientIdEnv: "INSTAGRAM_CLIENT_ID",
    clientSecretEnv: "INSTAGRAM_CLIENT_SECRET",
    authorizeUrl: "https://api.instagram.com/oauth/authorize",
    tokenUrl: "https://api.instagram.com/oauth/access_token",
    scopes: ["user_profile", "user_media"],
    instagramToken: true,
  },
};

export function isOAuthProvider(value: string): value is OAuthProvider {
  return value in OAUTH_PROVIDERS;
}

export interface OAuthCredentials {
  clientId: string;
  clientSecret: string;
}

export function getOAuthCredentialsFromEnv(
  provider: OAuthProvider
): OAuthCredentials | null {
  const config = OAUTH_PROVIDERS[provider];
  const clientId = process.env[config.clientIdEnv];
  const clientSecret = process.env[config.clientSecretEnv];
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret };
}

/** @deprecated Use getOAuthCredentialsFromEnv or app-level DB resolver */
export function getOAuthCredentials(provider: OAuthProvider) {
  const config = OAUTH_PROVIDERS[provider];
  const creds = getOAuthCredentialsFromEnv(provider);
  return {
    config,
    clientId: creds?.clientId,
    clientSecret: creds?.clientSecret,
  };
}

export function buildAuthorizeUrl(
  provider: OAuthProvider,
  redirectUri: string,
  state: string,
  credentials: Pick<OAuthCredentials, "clientId">
): string {
  const { config } = getOAuthCredentials(provider);
  const { clientId } = credentials;
  if (!clientId) {
    throw new Error(`${config.name} OAuth is not configured`);
  }

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    state,
  });

  if (provider === "google") {
    params.set("scope", config.scopes.join(" "));
    params.set("access_type", "online");
    params.set("prompt", "select_account");
  } else if (provider === "github") {
    params.set("scope", config.scopes.join(" "));
  } else if (provider === "facebook") {
    params.set("scope", config.scopes.join(","));
  } else if (provider === "instagram") {
    params.set("scope", config.scopes.join(","));
  }

  return `${config.authorizeUrl}?${params}`;
}

export async function exchangeOAuthCode(
  provider: OAuthProvider,
  code: string,
  redirectUri: string,
  credentials: OAuthCredentials
): Promise<string> {
  const { config } = getOAuthCredentials(provider);
  const { clientId, clientSecret } = credentials;
  if (!clientId || !clientSecret) {
    throw new Error(`${config.name} OAuth is not configured`);
  }

  if (provider === "instagram") {
    const body = new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "authorization_code",
      redirect_uri: redirectUri,
      code,
    });
    const res = await fetch(config.tokenUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    const data = (await res.json()) as {
      access_token?: string;
      error_message?: string;
    };
    if (!data.access_token) {
      throw new Error(data.error_message ?? "Instagram token exchange failed");
    }
    return data.access_token;
  }

  const body =
    provider === "github"
      ? {
          client_id: clientId,
          client_secret: clientSecret,
          code,
          redirect_uri: redirectUri,
        }
      : {
          client_id: clientId,
          client_secret: clientSecret,
          code,
          redirect_uri: redirectUri,
          grant_type: "authorization_code",
        };

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };

  const res = await fetch(config.tokenUrl, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });

  const data = (await res.json()) as {
    access_token?: string;
    error?: string;
    error_description?: string;
  };

  if (!data.access_token) {
    throw new Error(
      data.error_description ?? data.error ?? `${config.name} token exchange failed`
    );
  }

  return data.access_token;
}

export async function fetchOAuthProfile(
  provider: OAuthProvider,
  accessToken: string
): Promise<OAuthProfile> {
  switch (provider) {
    case "google":
      return fetchGoogleProfile(accessToken);
    case "github":
      return fetchGitHubProfile(accessToken);
    case "facebook":
      return fetchFacebookProfile(accessToken);
    case "instagram":
      return fetchInstagramProfile(accessToken);
    default:
      throw new Error(`Unknown provider: ${provider}`);
  }
}

async function fetchGoogleProfile(accessToken: string): Promise<OAuthProfile> {
  const res = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const data = (await res.json()) as {
    id?: string;
    email?: string;
    name?: string;
    picture?: string;
  };
  if (!data.id || !data.email) {
    throw new Error("Google did not return user info");
  }
  return {
    provider: "google",
    providerId: data.id,
    email: data.email.toLowerCase(),
    name: data.name,
    image: data.picture,
    accessToken,
  };
}

async function fetchGitHubProfile(accessToken: string): Promise<OAuthProfile> {
  const res = await fetch("https://api.github.com/user", {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/vnd.github+json",
    },
  });
  const data = (await res.json()) as {
    id?: number;
    login?: string;
    name?: string;
    avatar_url?: string;
    email?: string;
  };
  if (!data.id) throw new Error("GitHub did not return user info");

  let email = data.email?.toLowerCase();
  if (!email) {
    const emailsRes = await fetch("https://api.github.com/user/emails", {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/vnd.github+json",
      },
    });
    const emails = (await emailsRes.json()) as {
      email: string;
      primary: boolean;
      verified: boolean;
    }[];
    email =
      emails.find((e) => e.primary && e.verified)?.email ??
      emails.find((e) => e.verified)?.email ??
      emails[0]?.email;
  }

  if (!email) throw new Error("GitHub account has no public email");

  return {
    provider: "github",
    providerId: String(data.id),
    email: email.toLowerCase(),
    name: data.name ?? data.login,
    image: data.avatar_url,
    username: data.login,
    accessToken,
  };
}

async function fetchFacebookProfile(accessToken: string): Promise<OAuthProfile> {
  const params = new URLSearchParams({
    fields: "id,name,email,picture",
    access_token: accessToken,
  });
  const res = await fetch(
    `https://graph.facebook.com/me?${params}`
  );
  const data = (await res.json()) as {
    id?: string;
    name?: string;
    email?: string;
    picture?: { data?: { url?: string } };
    error?: { message: string };
  };
  if (data.error || !data.id) {
    throw new Error(data.error?.message ?? "Facebook did not return user info");
  }
  if (!data.email) {
    throw new Error("Facebook did not share your email. Allow email permission.");
  }
  return {
    provider: "facebook",
    providerId: data.id,
    email: data.email.toLowerCase(),
    name: data.name,
    image: data.picture?.data?.url,
    accessToken,
  };
}

async function fetchInstagramProfile(
  accessToken: string
): Promise<OAuthProfile> {
  const params = new URLSearchParams({
    fields: "id,username,account_type",
    access_token: accessToken,
  });
  const res = await fetch(
    `https://graph.instagram.com/me?${params}`
  );
  const data = (await res.json()) as {
    id?: string;
    username?: string;
    error?: { message: string };
  };
  if (data.error || !data.id) {
    throw new Error(data.error?.message ?? "Instagram did not return user info");
  }
  const email = `${data.username ?? data.id}@instagram.local`;
  return {
    provider: "instagram",
    providerId: data.id,
    email: email.toLowerCase(),
    name: data.username,
    username: data.username,
    accessToken,
  };
}

export function getConfiguredProvidersFromEnv(): OAuthProvider[] {
  return (Object.keys(OAUTH_PROVIDERS) as OAuthProvider[]).filter((provider) =>
    Boolean(getOAuthCredentialsFromEnv(provider))
  );
}

/** @deprecated Use app-level DB resolver */
export function getConfiguredProviders(): OAuthProvider[] {
  return getConfiguredProvidersFromEnv();
}
