import { execFile } from "node:child_process";
import { join } from "node:path";
import { promisify } from "node:util";

import type { Workplace, Workplaces } from "@cribbit/crib/agents";

const run = promisify(execFile);

/** Runs git in `cwd`, giving back what it printed. */
export type Git = (cwd: string, args: readonly string[]) => Promise<string>;

export const git: Git = async (cwd, args) => (await run("git", [...args], { cwd })).stdout.trim();

/** How much of a task's title a branch keeps, so branch names stay readable. */
const titleLength = 40;

/** A task's title as a branch name: its words, lower-cased and joined by dashes. */
const slugOf = (title: string): string => {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, titleLength)
    .replace(/^-+|-+$/g, "");

  return slug.length > 0 ? slug : "task";
};

/**
 * Where a crewmate does each task: a git worktree of the checkout under
 * `worktrees`, on a new branch from what the checkout has checked out, so
 * crewmates never edit the same files as each other or as the person.
 *
 * Once the task is over, the worktree is removed if everything in it was
 * committed, so the branch is all that's kept, and the branch goes too if
 * the agent committed nothing. A worktree with changes left uncommitted
 * stays, so no work is lost, and the report says where.
 */
export const worktreesOf = (checkout: string, worktrees: string, runGit: Git = git): Workplaces => {
  return async ({ id, title }): Promise<Workplace> => {
    const branch = `cribbit/${slugOf(title)}-${id.slice(0, 8)}`;
    const cwd = join(worktrees, id);
    const base = await runGit(checkout, ["rev-parse", "HEAD"]);

    await runGit(checkout, ["worktree", "add", "-b", branch, cwd, base]);

    return {
      cwd,
      brief:
        `You're working in a git worktree of your own, on the new branch ${branch}, so other ` +
        "agents can work in the same checkout at the same time. Commit your work on this " +
        "branch before you finish: the worktree is tidied away afterwards, and the branch is " +
        "what's kept.",
      leave: async () => {
        const uncommitted = (await runGit(cwd, ["status", "--porcelain"])).length > 0;

        if (uncommitted) {
          return `Its work is on the branch ${branch}, with changes it didn't commit left in ${cwd}.`;
        }

        const commits = Number(await runGit(cwd, ["rev-list", "--count", `${base}..HEAD`]));

        await runGit(checkout, ["worktree", "remove", cwd]);

        if (commits === 0) {
          await runGit(checkout, ["branch", "-D", branch]);
          return null;
        }

        return `Its work is on the branch ${branch}.`;
      },
    };
  };
};
