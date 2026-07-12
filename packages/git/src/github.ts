export interface GitHubRepo {
  id: number;
  name: string;
  fullName: string;
  owner: string;
  defaultBranch: string;
  url: string;
  private: boolean;
}

export interface GitHubUser {
  id: number;
  login: string;
  name: string | null;
  email: string | null;
  avatarUrl: string;
}

async function githubFetch<T>(path: string, token: string): Promise<T> {
  const response = await fetch(`https://api.github.com${path}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`GitHub API error ${response.status}: ${text}`);
  }
  return response.json() as Promise<T>;
}

export async function getGitHubUser(token: string): Promise<GitHubUser> {
  const data = await githubFetch<{
    id: number;
    login: string;
    name: string | null;
    email: string | null;
    avatar_url: string;
  }>("/user", token);

  let email = data.email;
  if (!email) {
    const emails = await githubFetch<{ email: string; primary: boolean }[]>(
      "/user/emails",
      token
    );
    email = emails.find((e) => e.primary)?.email ?? emails[0]?.email ?? null;
  }

  return {
    id: data.id,
    login: data.login,
    name: data.name,
    email,
    avatarUrl: data.avatar_url,
  };
}

export async function listGitHubRepos(token: string): Promise<GitHubRepo[]> {
  const data = await githubFetch<
    {
      id: number;
      name: string;
      full_name: string;
      owner: { login: string };
      default_branch: string;
      html_url: string;
      private: boolean;
    }[]
  >("/user/repos?per_page=100&sort=updated", token);

  return data.map((r) => ({
    id: r.id,
    name: r.name,
    fullName: r.full_name,
    owner: r.owner.login,
    defaultBranch: r.default_branch,
    url: r.html_url,
    private: r.private,
  }));
}

export async function exchangeGitHubCode(
  code: string
): Promise<{ accessToken: string; scope: string }> {
  const clientId = process.env.GITHUB_CLIENT_ID;
  const clientSecret = process.env.GITHUB_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error("GitHub OAuth is not configured");
  }

  const response = await fetch(
    "https://github.com/login/oauth/access_token",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
      }),
    }
  );

  const data = (await response.json()) as {
    access_token?: string;
    scope?: string;
    error?: string;
    error_description?: string;
  };

  if (!data.access_token) {
    throw new Error(data.error_description ?? data.error ?? "OAuth failed");
  }

  return { accessToken: data.access_token, scope: data.scope ?? "" };
}
