import { NextResponse } from "next/server";
import { listGitHubRepos } from "@myapp/git";
import { getAuthUser } from "@/lib/auth";
import { getGitHubToken } from "@/lib/tokens";

export async function GET(request: Request) {
  const user = await getAuthUser(request);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const token = getGitHubToken(user);
  if (!token) {
    return NextResponse.json(
      { error: "GitHub not connected. Sign in with GitHub first." },
      { status: 400 }
    );
  }

  try {
    const repos = await listGitHubRepos(token);
    return NextResponse.json(repos);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to list repos" },
      { status: 500 }
    );
  }
}
