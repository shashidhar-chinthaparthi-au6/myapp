import type { AgentRun } from "./types";

export function formatAgentRunMessage(run: AgentRun): string {
  const status = run.status.replace(/_/g, " ");
  const lines: string[] = [`**Code agent** — ${status}`, ""];

  if (run.logs.length > 0) {
    lines.push("**Progress:**");
    for (const log of run.logs.slice(-5)) {
      lines.push(`• ${log}`);
    }
    lines.push("");
  }

  if (run.diffSummary) {
    lines.push(`**Summary:** ${run.diffSummary}`);
    if (run.commitMessage) {
      lines.push(`**Commit:** \`${run.commitMessage}\``);
    }
    lines.push("");
  }

  if (run.error) {
    lines.push(`**Error:** ${run.error.slice(0, 500)}`);
    lines.push("");
  }

  if (run.deployUrl) {
    lines.push(`**Deployed:** ${run.deployUrl}`);
  }

  if (run.status === "awaiting_approval") {
    lines.push("Review the changes and approve or reject below.");
  }

  return lines.join("\n").trim();
}
