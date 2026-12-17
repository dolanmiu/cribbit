import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";

import type { Workplace, Workplaces } from "@cribbit/crib/agents";

import { withoutRepository } from "../home/gitEnvironment";
import { commitsSince } from "./gitFacts";
import { leftBehindIn, reasonsToKeep, reportOf, stashedOn } from "./leftBehind";
import { oneAtATime } from "./oneAtATime";
import { type Gh, gh, openPullRequest } from "./pullRequests";
import { copiedAsIs, readWorktreeSetup, setUpWorktree, type WorktreeSetup } from "./worktreeSetup";

const run = promisify(execFile);

/**
 * Runs git in `cwd`, giving back what it printed, but for the line end. Only
 * the end is trimmed: `--porcelain` starts some entries with a space.
 */
export type Git = (
  cwd: string,
  args: readonly string[],
  /** Variables to run it with beside the person's own, such as a scratch index. */
  env?: Readonly<Record<string, string>>,
) => Promise<string>;

export const git: Git = async (cwd, args, env = {}) =>
  (
    await run("git", [...args], { cwd, env: { ...withoutRepository(process.env), ...env } })
  ).stdout.trimEnd();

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

/** What the agent of work delivered as a pull request is told of it, at the end of its brief. */
const pullRequestBrief =
  "\n\nOnce you finish, your branch is pushed and opened as a pull request, with what you say " +
  "last as its description, so end by saying what you changed and why.";

/** What the agent is told of where it works, ahead of the task. */
const briefOf = (branch: string, again: boolean, pullRequest: boolean): string =>
  "You're working in a git worktree of your own, on " +
  (again
    ? `the branch ${branch}, where an earlier try at this task left its work`
    : `the new branch ${branch}`) +
  ", so other agents can work in the same checkout at the same time. Stay on this branch and " +
  "commit your work on it before you finish: the worktree is tidied away afterwards, and the " +
  "branch is what's kept.\n\n" +
  "You share the repository with the person and with those other agents: its other worktrees " +
  "and branches, its stash, and any servers or watchers running on this computer, with the " +
  "ports they use. Leave all of those as they are. Don't remove, reset, switch or stop them, " +
  "and don't `cd` out of this worktree to run git anywhere else. If one of them seems to be " +
  "in your way, or seems broken, ask the person rather than fixing it yourself." +
  (pullRequest ? pullRequestBrief : "");

/**
 * The commit the remote's default branch is at, fetched first, for a
 * crewmate's work to start from what everyone else has rather than from
 * whatever the person has checked out, which may be half done or behind.
 */
const remoteHead = async (checkout: string, runGit: Git): Promise<string> => {
  const head = () => runGit(checkout, ["rev-parse", "--verify", "refs/remotes/origin/HEAD"]);

  await runGit(checkout, ["fetch", "--quiet", "origin"]);

  // A clone knows the remote's default branch; a remote added by hand has to ask it.
  return head().catch(async () => {
    await runGit(checkout, ["remote", "set-head", "origin", "--auto"]);
    return head();
  });
};

/**
 * Runs each worktree's setup after the last has finished. Installs share
 * caches, so several crewmates installing at once can trip over each other.
 */
const oneSetupAtATime = () => {
  let last: Promise<unknown> = Promise.resolve();

  return (setUp: () => Promise<void>): Promise<void> => {
    const next = last.then(setUp);

    last = next.catch(() => {});
    return next;
  };
};

/** Where a checkout's HEAD is, as a report says it. */
const placeOf = (head: string): string =>
  head === "HEAD" ? "a detached HEAD" : `the branch ${head}`;

/**
 * Where a crewmate does each task: a git worktree of the checkout under
 * `worktrees`, on a new branch from what the checkout has checked out, so
 * crewmates never edit the same files as each other or as the person. A
 * task taken up again carries on where the last try left it: in the
 * worktree it kept, or on the branch it committed to.
 *
 * The whole crew's git commands for the checkout run one at a time, since a
 * crew starts together, and worktrees made at once can fail.
 *
 * A checkout's `.cribbit/worktrees.json` sets each new worktree up before
 * its task (`WorktreeSetup`), one crewmate at a time: files to copy in, such
 * as an `.env`, commands to run, such as `npm ci`, and what the work starts
 * from. A setup that fails fails the task with what it printed, and takes
 * the worktree away again.
 *
 * Once the task is over, the worktree is removed only if git shows that
 * nothing would be lost with it, so the branch is all that's kept, and the
 * branch goes too if the agent committed nothing. A worktree with anything
 * else in it stays, such as changes left uncommitted, an `.env` or commits on
 * a detached HEAD, and the report says why, and which branches hold the work.
 *
 * Work to be delivered as a pull request starts from the remote's default
 * branch, whatever the setup says, so the pull request holds only the task's
 * own commits, and its branch is pushed and opened as one once it's done
 * (`openPullRequest`).
 */
export const worktreesOf = (
  checkout: string,
  worktrees: string,
  gitAt: Git = git,
  ghAt: Gh = gh,
): Workplaces => {
  const runGit = oneAtATime(gitAt);
  const inTurn = oneSetupAtATime();

  return async ({ id, title, pullRequest = false }): Promise<Workplace> => {
    const setup: WorktreeSetup = await readWorktreeSetup(checkout);
    const branch = `cribbit/${slugOf(title)}-${id.slice(0, 8)}`;
    const cwd = join(worktrees, id);
    const exists = async (name: string) =>
      (await runGit(checkout, ["branch", "--list", name])).length > 0;
    // A pull request goes into the remote's default branch, so it starts there too.
    const head =
      setup.startFrom === "remote" || pullRequest
        ? await remoteHead(checkout, runGit)
        : await runGit(checkout, ["rev-parse", "HEAD"]);
    const hasBranch = await exists(branch);
    // A worktree an earlier try kept, with its work in it, is where the task carries on.
    const kept = existsSync(join(cwd, ".git"));

    if (!kept) {
      await runGit(
        checkout,
        hasBranch ? ["worktree", "add", cwd, branch] : ["worktree", "add", "-b", branch, cwd, head],
      );
      // A worktree that couldn't be set up goes again: nothing has worked in it yet.
      await inTurn(() => setUpWorktree(checkout, cwd, setup)).catch(async (error: unknown) => {
        await runGit(checkout, ["worktree", "remove", "--force", cwd]);

        if (!hasBranch) {
          await runGit(checkout, ["branch", "-D", branch]);
        }

        throw error;
      });
    }

    // Commits are counted from where the branch left the checkout, however long ago.
    const base = hasBranch ? await runGit(checkout, ["merge-base", head, branch]) : head;
    // Where the checkout and the worktree are, to see afterwards that the agent left both be.
    const checkoutAt = () => runGit(checkout, ["rev-parse", "--abbrev-ref", "HEAD"]);
    const gitDirOf = () => runGit(cwd, ["rev-parse", "--absolute-git-dir"]);
    const checkoutWas = await checkoutAt();
    const gitDir = await gitDirOf();

    return {
      cwd,
      brief: briefOf(branch, hasBranch || kept, pullRequest),
      leave: async () => {
        // The agent may have deleted a branch, even its own.
        const commitsOn = async (name: string) =>
          (await exists(name)) ? commitsSince(checkout, runGit, base, `refs/heads/${name}`) : null;
        const checkoutIs = await checkoutAt();
        const moved =
          checkoutIs === checkoutWas
            ? null
            : `While it worked, the checkout itself moved from ${placeOf(checkoutWas)} to ` +
              `${placeOf(checkoutIs)}.`;
        // Something else took the worktree away, or pointed it at another repository: leave it be.
        const strayed = !existsSync(join(cwd, ".git"))
          ? `Its worktree in ${cwd} was removed while it worked.`
          : (await gitDirOf()) === gitDir
            ? null
            : `Its worktree in ${cwd} no longer belongs to this checkout, so it was left as it is.`;

        if (strayed !== null) {
          const commits = await commitsOn(branch);

          return reportOf({
            branches: commits === null ? [] : [{ name: branch, commits }],
            kept: [],
            cwd,
            stashed: false,
            notes: [strayed, moved],
          });
        }

        const left = await leftBehindIn(cwd, runGit, await copiedAsIs(checkout, cwd, setup));
        const kept = reasonsToKeep(left);
        const own = await commitsOn(branch);
        // The agent may have moved to a branch of its own: its work is there too.
        const other = left.current !== null && left.current !== branch ? left.current : null;
        const onOther = other === null ? null : await commitsOn(other);
        const stashed = await stashedOn(cwd, runGit, other === null ? [branch] : [branch, other]);

        if (kept.length === 0) {
          await runGit(checkout, ["worktree", "remove", cwd]);
        }

        const ownStays = kept.length > 0 && left.current === branch;

        if (own === null && !ownStays && (await exists(branch))) {
          await runGit(checkout, ["branch", "-D", branch]);
        }

        return reportOf({
          branches: [
            own !== null || ownStays ? { name: branch, commits: own } : null,
            other !== null && (onOther !== null || kept.length > 0)
              ? { name: other, commits: onOther }
              : null,
          ].filter((each) => each !== null),
          kept,
          cwd,
          stashed,
          notes: [moved],
        });
      },
      // Only what the agent committed on its own branch goes in the pull request.
      deliver: async (words) =>
        (await exists(branch)) &&
        (await commitsSince(checkout, runGit, base, `refs/heads/${branch}`)) !== null
          ? openPullRequest(checkout, branch, words, runGit, ghAt)
          : {
              line: `It committed nothing on the branch ${branch}, so there's no pull request to open.`,
              pullRequest: null,
            },
    };
  };
};
