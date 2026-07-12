import { NextResponse } from "next/server";
import type { IntegrationStatus } from "@myapp/shared";
import { getAuthUser } from "@/lib/auth";

export async function GET(request: Request) {
  const user = await getAuthUser(request);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const status: IntegrationStatus = {
    github: {
      connected: Boolean(user.githubTokenEncrypted),
      username: user.githubUsername ?? undefined,
    },
    vercel: {
      connected: Boolean(user.vercelTokenEncrypted),
      projectName: user.vercelProjectName ?? undefined,
    },
    repo: user.connectedRepo
      ? {
          id: user.connectedRepo.id,
          owner: user.connectedRepo.owner,
          name: user.connectedRepo.name,
          fullName: user.connectedRepo.fullName,
          defaultBranch: user.connectedRepo.defaultBranch,
          url: user.connectedRepo.url,
        }
      : undefined,
  };

  return NextResponse.json(status);
}
