import { runAgentJob, type AgentConfig } from "@myapp/agent";
import { AIPreset, AgentRun } from "@myapp/db";
import { createAgentRunSchema } from "@myapp/shared";
import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { toAgentRunResponse } from "@/lib/serializers";
import { getGitHubToken, getVercelToken } from "@/lib/tokens";

export async function GET(request: Request) {
  const user = await getAuthUser(request);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const runs = await AgentRun.find({ userId: user._id })
    .sort({ createdAt: -1 })
    .limit(20);

  return NextResponse.json(runs.map(toAgentRunResponse));
}

export async function POST(request: Request) {
  const user = await getAuthUser(request);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!user.connectedRepo) {
    return NextResponse.json(
      { error: "Connect a GitHub repository first" },
      { status: 400 }
    );
  }

  const githubToken = getGitHubToken(user);
  if (!githubToken) {
    return NextResponse.json(
      { error: "GitHub not connected" },
      { status: 400 }
    );
  }

  const body = await request.json();
  const parsed = createAgentRunSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid input", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  let preset = parsed.data.presetId
    ? await AIPreset.findOne({ _id: parsed.data.presetId, userId: user._id })
    : await AIPreset.findOne({ userId: user._id, isDefault: true });

  if (!preset) {
    preset = await AIPreset.findOne({ userId: user._id });
  }

  if (!preset) {
    return NextResponse.json(
      { error: "Create an AI preset in Settings first" },
      { status: 400 }
    );
  }

  const run = await AgentRun.create({
    userId: user._id,
    conversationId: parsed.data.conversationId,
    prompt: parsed.data.prompt,
    repoUrl: user.connectedRepo.url,
    repoFullName: user.connectedRepo.fullName,
    status: "pending",
    logs: ["Agent run queued..."],
  });

  const config: AgentConfig = {
    runId: run._id.toString(),
    prompt: parsed.data.prompt,
    repoUrl: user.connectedRepo.url,
    repoFullName: user.connectedRepo.fullName,
    defaultBranch: user.connectedRepo.defaultBranch,
    githubToken,
    vercelToken: getVercelToken(user) ?? undefined,
    vercelProjectName: user.vercelProjectName ?? undefined,
    provider: preset.provider,
    model: preset.model,
    temperature: preset.temperature,
  };

  runAgentJob(config).catch(console.error);

  return NextResponse.json(toAgentRunResponse(run), { status: 201 });
}
