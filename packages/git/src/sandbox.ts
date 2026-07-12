import { mkdtemp, rm } from "fs/promises";
import { join } from "path";
import { tmpdir } from "os";
import simpleGit, { type SimpleGit } from "simple-git";

export interface RepoSandbox {
  dir: string;
  git: SimpleGit;
  cleanup: () => Promise<void>;
}

export async function createSandbox(
  repoUrl: string,
  token: string,
  branch?: string
): Promise<RepoSandbox> {
  const dir = await mkdtemp(join(tmpdir(), "myapp-agent-"));
  const authUrl = repoUrl.replace(
    "https://",
    `https://x-access-token:${token}@`
  );

  const git = simpleGit();
  await git.clone(authUrl, dir, ["--depth", "1"]);

  const sandboxGit = simpleGit(dir);
  if (branch) {
    try {
      await sandboxGit.checkout(branch);
    } catch {
      await sandboxGit.checkoutLocalBranch(branch);
    }
  }

  return {
    dir,
    git: sandboxGit,
    cleanup: async () => {
      await rm(dir, { recursive: true, force: true });
    },
  };
}

export async function listFiles(
  git: SimpleGit,
  maxFiles = 200
): Promise<string[]> {
  const result = await git.raw(["ls-files"]);
  return result
    .split("\n")
    .filter(Boolean)
    .slice(0, maxFiles);
}

export async function readRepoFile(
  git: SimpleGit,
  filePath: string
): Promise<string> {
  return git.show([`HEAD:${filePath}`]);
}

export async function writeRepoFile(
  dir: string,
  filePath: string,
  content: string
): Promise<void> {
  const { mkdir, writeFile } = await import("fs/promises");
  const { dirname, join: pathJoin } = await import("path");
  const fullPath = pathJoin(dir, filePath);
  await mkdir(dirname(fullPath), { recursive: true });
  await writeFile(fullPath, content, "utf8");
}

export async function getStagedDiff(git: SimpleGit): Promise<string> {
  await git.add(".");
  return git.diff(["--staged"]);
}

export async function commitAndPush(
  git: SimpleGit,
  message: string,
  branch: string,
  token: string
): Promise<string> {
  const status = await git.status();
  if (status.files.length === 0) {
    throw new Error("No changes to commit");
  }

  await git.add(".");
  const commit = await git.commit(message);
  const remotes = await git.getRemotes(true);
  const origin = remotes.find((r) => r.name === "origin");
  if (origin?.refs?.fetch) {
    const pushUrl = origin.refs.fetch.replace(
      "https://",
      `https://x-access-token:${token}@`
    );
    await git.push(pushUrl, branch);
  } else {
    await git.push("origin", branch);
  }
  return commit.commit;
}
