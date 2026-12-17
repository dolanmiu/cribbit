import type { Git } from "@cribbit/crib/agents";

/**
 * What git says when another git command in the same repository has what it
 * needs: a lock it holds, or a worktree it's part-way through making, whose
 * entry under `.git/worktrees` has no `commondir` yet.
 */
const busy = /\.lock\b|could not lock|failed to read .*commondir/i;

/** How long a command that found the repository busy waits to try again. */
const retryMs = 250;

const messageOf = (error: unknown): string => {
  return error instanceof Error ? error.message : String(error);
};

/**
 * Runs git commands in one repository one after another, each once the last
 * has finished, and tries one that found the repository busy once more.
 *
 * A crew that starts together makes all its worktrees at once, and git
 * commands racing in one repository fail now and then: a `worktree add` can
 * read another's half-made entry and stop with "failed to read …/commondir".
 * Agents run git in their own worktrees as well, which nothing here can
 * queue, so a command that still finds a lock taken waits and tries again.
 */
export const oneAtATime = (runGit: Git): Git => {
  let last: Promise<unknown> = Promise.resolve();

  const tryTwice: Git = async (cwd, args, env) => {
    try {
      return await runGit(cwd, args, env);
    } catch (error) {
      if (!busy.test(messageOf(error))) {
        throw error;
      }

      await new Promise((resolve) => setTimeout(resolve, retryMs));
      return runGit(cwd, args, env);
    }
  };

  return (cwd, args, env) => {
    const next = last.then(() => tryTwice(cwd, args, env));

    // One command failing doesn't hold up the rest.
    last = next.catch(() => {});
    return next;
  };
};
