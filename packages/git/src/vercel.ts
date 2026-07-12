export interface VercelProject {
  id: string;
  name: string;
  framework: string | null;
}

export interface VercelDeployment {
  id: string;
  url: string;
  state: string;
  createdAt: number;
}

async function vercelFetch<T>(
  path: string,
  token: string,
  init?: RequestInit
): Promise<T> {
  const response = await fetch(`https://api.vercel.com${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Vercel API error ${response.status}: ${text}`);
  }
  return response.json() as Promise<T>;
}

export async function listVercelProjects(
  token: string
): Promise<VercelProject[]> {
  const data = await vercelFetch<{ projects: VercelProject[] }>(
    "/v9/projects",
    token
  );
  return data.projects ?? [];
}

export async function getLatestDeployment(
  token: string,
  projectName: string,
  branch?: string
): Promise<VercelDeployment | null> {
  const params = new URLSearchParams({ project: projectName, limit: "5" });
  if (branch) params.set("branch", branch);

  const data = await vercelFetch<{ deployments: VercelDeployment[] }>(
    `/v6/deployments?${params}`,
    token
  );

  return data.deployments?.[0] ?? null;
}

export async function waitForDeployment(
  token: string,
  deploymentId: string,
  maxAttempts = 30
): Promise<VercelDeployment> {
  for (let i = 0; i < maxAttempts; i++) {
    const deployment = await vercelFetch<VercelDeployment>(
      `/v13/deployments/${deploymentId}`,
      token
    );
    if (deployment.state === "READY" || deployment.state === "ERROR") {
      return deployment;
    }
    await new Promise((r) => setTimeout(r, 5000));
  }
  throw new Error("Deployment timed out");
}
