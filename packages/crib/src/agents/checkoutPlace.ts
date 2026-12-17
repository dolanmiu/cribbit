import {
  changedIn,
  type Commits,
  commitsSince,
  describeCommits,
  filesOf,
  type Git,
} from "./gitFacts";
import type { Workplaces } from "./workplace";

/** Keeps the checkout as it stands before or after a task, for taking the task back later. */
export type Checkpoints = (taskId: string, end: "before" | "after") => Promise<void>;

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
 * The checkout itself, as the place its own critter does each task, whichever
 * runner runs it. Nothing is made or tidied away, but what the task did is
 * measured with `runGit`, as a crewmate's is: the commits it made, and the
 * files it left changed, since an agent says it's done whether or not it is.
 *
 * The person may be working in the checkout too, so only files whose state
 * changed while the task ran count as the task's; one they had already
 * changed and the agent changed further goes unnamed. A folder git doesn't
 * know as a checkout says nothing.
 *
 * Where the runner keeps `checkpoints`, it keeps one before the task and one
 * after, so the task's changes can be taken back. One that couldn't be kept,
 * such as in a checkout with no commits yet, leaves the task as it is, which
 * then can't be taken back.
 */
export const checkoutPlaceOf =
  (checkout: string, runGit: Git, checkpoints?: Checkpoints): Workplaces =>
  async ({ id }) => {
    const known = await runGit(checkout, ["rev-parse", "--git-dir"]).then(
      () => true,
      () => false,
    );

    if (!known) {
      return { cwd: checkout, brief: "", leave: async () => null };
    }

    // A checkout with no commits yet has no start to count from.
    const start = await runGit(checkout, ["rev-parse", "--verify", "HEAD"]).catch(() => null);
    const before = await changedIn(checkout, runGit);
    const kept =
      start === null || checkpoints === undefined
        ? false
        : await checkpoints(id, "before").then(
            () => true,
            () => false,
          );

    return {
      cwd: checkout,
      brief: "",
      leave: async () => {
        if (kept) {
          await checkpoints?.(id, "after").catch(() => {});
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
