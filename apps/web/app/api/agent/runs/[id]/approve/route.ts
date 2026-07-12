import { approveAndPush } from "@myapp/agent";
import { AgentRun } from "@myapp/db";
import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { toAgentRunResponse } from "@/lib/serializers";
import { getGitHubToken, getVercelToken } from "@/lib/tokens";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  const user = await getAuthUser(request);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const run = await AgentRun.findOne({ _id: id, userId: user._id });
  if (!run) {
    return NextResponse.json({ error: "Run not found" }, { status: 404 });
  }

  if (run.status !== "awaiting_approval") {
    return NextResponse.json(
      { error: "Run is not awaiting approval" },
      { status: 400 }
    );
  }

  const githubToken = getGitHubToken(user);
  if (!githubToken || !user.connectedRepo || !run.branch || !run.commitMessage) {
    return NextResponse.json(
      { error: "Missing required data for push" },
      { status: 400 }
    );
  }

  try {
    await AgentRun.findByIdAndUpdate(id, {
      $set: { status: "running" },
      $push: { logs: "Pushing approved changes..." },
    });

    const { commitSha, deployUrl } = await approveAndPush({
      runId: id,
      prompt: run.prompt,
      repoUrl: user.connectedRepo.url,
      repoFullName: user.connectedRepo.fullName,
      defaultBranch: user.connectedRepo.defaultBranch,
      githubToken,
      vercelToken: getVercelToken(user) ?? undefined,
      vercelProjectName: user.vercelProjectName ?? undefined,
      provider: "sarvam",
      model: "sarvam-30b",
      temperature: 0.3,
      branch: run.branch,
      commitMessage: run.commitMessage,
    });

    const updated = await AgentRun.findByIdAndUpdate(
      id,
      {
        $set: {
          status: "completed",
          commitSha,
          deployUrl,
          approvedAt: new Date(),
        },
        $push: {
          logs: deployUrl
            ? `Deployed to ${deployUrl}`
            : "Changes pushed successfully.",
        },
      },
      { new: true }
    );

    return NextResponse.json(toAgentRunResponse(updated!));
  } catch (error) {
    await AgentRun.findByIdAndUpdate(id, {
      $set: {
        status: "failed",
        error: error instanceof Error ? error.message : "Push failed",
      },
    });
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Push failed" },
      { status: 500 }
    );
  }
}
