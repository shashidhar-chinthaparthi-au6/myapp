import { providerRegistry } from "@myapp/ai";
import { AgentRun } from "@myapp/db";
import {
  createSandbox,
  getLatestDeployment,
  getStagedDiff,
  listFiles,
  readRepoFile,
  writeRepoFile,
  commitAndPush,
} from "@myapp/git";
import type { AIProviderId } from "@myapp/shared";
import { getOutputTokenLimit } from "@myapp/shared";

export interface AgentConfig {
  runId: string;
  prompt: string;
  repoUrl: string;
  repoFullName: string;
  defaultBranch: string;
  githubToken: string;
  vercelToken?: string;
  vercelProjectName?: string;
  provider: AIProviderId;
  model: string;
  temperature: number;
}

export interface AgentFileChange {
  path: string;
  content: string;
}

interface AgentPlan {
  files: AgentFileChange[];
  commitMessage: string;
  summary: string;
}

const SYSTEM_PROMPT = `You are a code development agent. Given a user request and repository file listing with sample file contents, respond with ONLY valid JSON (no markdown fences) in this format:
{
  "files": [{ "path": "relative/path", "content": "full file content" }],
  "commitMessage": "conventional commit message",
  "summary": "brief summary of changes for user approval"
}
Only modify files necessary for the request. Include complete file contents, not diffs.`;

async function collectRepoContext(
  sandbox: Awaited<ReturnType<typeof createSandbox>>
): Promise<string> {
  const files = await listFiles(sandbox.git, 50);
  const samples: string[] = [];

  for (const file of files.slice(0, 15)) {
    if (/\.(png|jpg|gif|ico|woff|lock)$/i.test(file)) continue;
    try {
      const content = await readRepoFile(sandbox.git, file);
      samples.push(`--- ${file} ---\n${content.slice(0, 2000)}`);
    } catch {
      // skip unreadable files
    }
  }

  return `Files in repo:\n${files.join("\n")}\n\nSample contents:\n${samples.join("\n\n")}`;
}

async function generatePlan(
  config: AgentConfig,
  repoContext: string
): Promise<AgentPlan> {
  const provider = providerRegistry.getProvider(config.provider);
  const messages = [
    { role: "system" as const, content: SYSTEM_PROMPT },
    {
      role: "user" as const,
      content: `Repository: ${config.repoFullName}\n\n${repoContext}\n\nUser request: ${config.prompt}`,
    },
  ];

  let raw = "";
  const maxTokens = getOutputTokenLimit(config.model);

  for await (const chunk of provider.chat(messages, {
    model: config.model,
    temperature: config.temperature ?? 0.3,
    maxTokens,
    reasoningEffort: "low",
  })) {
    raw += chunk;
  }

  const jsonMatch = raw.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error("Agent failed to produce a valid plan");

  const plan = JSON.parse(jsonMatch[0]) as AgentPlan;
  if (!plan.files?.length || !plan.commitMessage) {
    throw new Error("Agent plan missing required fields");
  }
  return plan;
}

async function applyFiles(
  sandbox: Awaited<ReturnType<typeof createSandbox>>,
  files: AgentFileChange[]
) {
  for (const file of files) {
    await writeRepoFile(sandbox.dir, file.path, file.content);
  }
}

export async function runAgentJob(config: AgentConfig): Promise<void> {
  const run = await AgentRun.findById(config.runId);
  if (!run) return;

  const branch = `agent/${Date.now()}`;
  let sandbox: Awaited<ReturnType<typeof createSandbox>> | null = null;

  try {
    await AgentRun.findByIdAndUpdate(config.runId, {
      $set: { status: "running", branch },
      $push: { logs: "Cloning repository..." },
    });

    sandbox = await createSandbox(
      config.repoUrl,
      config.githubToken,
      config.defaultBranch
    );

    await sandbox.git.checkoutLocalBranch(branch);

    await AgentRun.findByIdAndUpdate(config.runId, {
      $push: { logs: "Analyzing repository with AI..." },
    });

    const repoContext = await collectRepoContext(sandbox);
    const plan = await generatePlan(config, repoContext);

    await AgentRun.findByIdAndUpdate(config.runId, {
      $push: { logs: `Applying ${plan.files.length} file change(s)...` },
    });

    await applyFiles(sandbox, plan.files);
    const diff = await getStagedDiff(sandbox.git);

    await AgentRun.findByIdAndUpdate(config.runId, {
      $set: {
        status: "awaiting_approval",
        commitMessage: plan.commitMessage,
        diffSummary: plan.summary,
        diffContent: diff.slice(0, 50000),
        plannedFiles: plan.files,
      },
      $push: { logs: "Changes ready for your approval." },
    });
  } catch (error) {
    await AgentRun.findByIdAndUpdate(config.runId, {
      $set: {
        status: "failed",
        error: error instanceof Error ? error.message : "Agent failed",
      },
      $push: {
        logs: `Error: ${error instanceof Error ? error.message : "Unknown"}`,
      },
    });
  } finally {
    if (sandbox) await sandbox.cleanup();
  }
}

export async function approveAndPush(
  config: AgentConfig & { branch: string; commitMessage: string }
): Promise<{ commitSha: string; deployUrl?: string }> {
  const run = await AgentRun.findById(config.runId);
  if (!run?.plannedFiles?.length) {
    throw new Error("No pending changes found");
  }

  let sandbox: Awaited<ReturnType<typeof createSandbox>> | null = null;

  try {
    sandbox = await createSandbox(
      config.repoUrl,
      config.githubToken,
      config.defaultBranch
    );

    await sandbox.git.checkoutLocalBranch(config.branch);
    await applyFiles(sandbox, run.plannedFiles);
    await getStagedDiff(sandbox.git);

    const commitSha = await commitAndPush(
      sandbox.git,
      config.commitMessage,
      config.branch,
      config.githubToken
    );

    let deployUrl: string | undefined;
    if (config.vercelToken && config.vercelProjectName) {
      await new Promise((r) => setTimeout(r, 10000));
      const deployment = await getLatestDeployment(
        config.vercelToken,
        config.vercelProjectName,
        config.branch
      );
      deployUrl = deployment?.url
        ? `https://${deployment.url}`
        : undefined;
    }

    return { commitSha, deployUrl };
  } finally {
    if (sandbox) await sandbox.cleanup();
  }
}
