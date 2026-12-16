import { execFile } from "node:child_process";
import { join } from "node:path";
import { promisify } from "node:util";

import type { Workplace, Workplaces } from "@cribbit/crib/agents";

import { leftBehindIn, reasonsToKeep, reportOf, stashedOn } from "./leftBehind";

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
 * Once the task is over, the worktree is removed only if git shows that
 * nothing would be lost with it, so the branch is all that's kept, and the
 * branch goes too if the agent committed nothing. A worktree with anything
 * else in it stays, such as changes left uncommitted, an `.env` or commits on
 * a detached HEAD, and the report says why, and which branches hold the work.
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
        "agents can work in the same checkout at the same time. Stay on this branch and commit " +
        "your work on it before you finish: the worktree is tidied away afterwards, and the " +
        "branch is what's kept.",
      leave: async () => {
        const left = await leftBehindIn(cwd, runGit);
        const kept = reasonsToKeep(left);
        const commitsOn = async (name: string) =>
          Number(await runGit(cwd, ["rev-list", "--count", `${base}..refs/heads/${name}`]));
        const own = await commitsOn(branch);
        // The agent may have moved to a branch of its own: its work is there too.
        const other = left.current !== null && left.current !== branch ? left.current : null;
        const onOther = other === null ? 0 : await commitsOn(other);
        const stashed = await stashedOn(cwd, runGit, other === null ? [branch] : [branch, other]);

        if (kept.length === 0) {
          await runGit(checkout, ["worktree", "remove", cwd]);
        }

        const ownStays = kept.length > 0 && left.current === branch;

        if (own === 0 && !ownStays) {
          await runGit(checkout, ["branch", "-D", branch]);
        }

        return reportOf({
          branches: [
            own > 0 || ownStays ? branch : null,
            other !== null && (onOther > 0 || kept.length > 0) ? other : null,
          ].filter((name) => name !== null),
          kept,
          cwd,
          stashed,
        });
      },
    };
  };
};
