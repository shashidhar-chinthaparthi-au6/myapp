import type { AgentRunDocument, AIPresetDocument } from "@myapp/db";
import type { AgentRun, AIPreset } from "@myapp/shared";

export function toPresetResponse(doc: AIPresetDocument): AIPreset {
  return {
    id: doc._id.toString(),
    name: doc.name,
    provider: doc.provider,
    model: doc.model,
    temperature: doc.temperature,
    maxTokens: doc.maxTokens ?? undefined,
    reasoningEffort: doc.reasoningEffort ?? undefined,
    isDefault: doc.isDefault,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export function toAgentRunResponse(doc: AgentRunDocument): AgentRun {
  return {
    id: doc._id.toString(),
    prompt: doc.prompt,
    status: doc.status,
    repoUrl: doc.repoUrl ?? undefined,
    repoFullName: doc.repoFullName ?? undefined,
    branch: doc.branch ?? undefined,
    commitSha: doc.commitSha ?? undefined,
    commitMessage: doc.commitMessage ?? undefined,
    diffSummary: doc.diffSummary ?? undefined,
    diffContent: doc.diffContent ?? undefined,
    deployUrl: doc.deployUrl ?? undefined,
    logs: doc.logs ?? [],
    error: doc.error ?? undefined,
    approvedAt: doc.approvedAt?.toISOString(),
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}
