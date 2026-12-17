import { existsSync } from "node:fs";
import { join } from "node:path";

import type { Workplaces } from "@cribbit/crib/agents";

import { keepCheckpoint } from "./checkpoints";
import { changedIn, type Commits, commitsSince, describeCommits, filesOf } from "./gitFacts";
import { type Git, git } from "./worktrees";

/** What a task in the checkout itself did, as git shows it, for its report. */
export const checkoutReport = (
  branch: string | null,
  commits: Commits | null,
  uncommitted: readonly string[],
): string | null => {
  const on = branch === null ? "On a detached HEAD" : `On the branch ${branch}`;
  const parts = [
    commits === null ? null : `${on}, it made ${describeCommits(commits)}.`,
    uncommitted.length === 0 ? null : `It left ${filesOf(uncommitted)} changed but not committed.`,
  ].filter((part) => part !== null);

  return parts.length > 0 ? parts.join(" ") : null;
};

/**
 * The checkout itself, as the place its own critter does each task. Nothing
 * is made or tidied away, but what the task did is measured with git, as a
 * crewmate's is: the commits it made, and the files it left changed, since
 * an agent says it's done whether or not it is.
 *
 * The person may be working in the checkout too, so only files whose state
 * changed while the task ran count as the task's; one they had already
 * changed and the agent changed further goes unnamed. A folder that isn't a
 * git checkout says nothing.
 *
 * It keeps the checkout as it was before the task and after it, as
 * checkpoints, so the task's changes can be taken back (`undoIn`). A
 * checkpoint that couldn't be kept, such as in a checkout with no commits
 * yet, leaves the task as it is, which then can't be taken back.
 */
export const checkoutPlaceOf =
  (checkout: string, runGit: Git = git): Workplaces =>
  async ({ id }) => {
    if (!existsSync(join(checkout, ".git"))) {
      return { cwd: checkout, brief: "", leave: async () => null };
    }

    // A checkout with no commits yet has no start to count from.
    const start = await runGit(checkout, ["rev-parse", "--verify", "HEAD"]).catch(() => null);
    const before = await changedIn(checkout, runGit);
    const kept =
      start === null
        ? false
        : await keepCheckpoint(checkout, id, "before", runGit).then(
            () => true,
            () => false,
          );

    return {
      cwd: checkout,
      brief: "",
      leave: async () => {
        if (kept) {
          await keepCheckpoint(checkout, id, "after", runGit).catch(() => {});
        }

        const branch = await runGit(checkout, ["branch", "--show-current"]);
        const after = await changedIn(checkout, runGit);
        const commits = start === null ? null : await commitsSince(checkout, runGit, start, "HEAD");

        return checkoutReport(
          branch.length > 0 ? branch : null,
          commits,
          [...after].filter(([file, state]) => before.get(file) !== state).map(([file]) => file),
        );
      },
    };
  };
