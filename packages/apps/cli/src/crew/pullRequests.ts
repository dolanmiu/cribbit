import { execFile } from "node:child_process";
import { promisify } from "node:util";

import type { Delivered, PullRequestWords } from "@cribbit/crib/agents";
import type { Git } from "@cribbit/crib/agents";

import { withoutRepository } from "../home/gitEnvironment";

const run = promisify(execFile);

/** Runs `gh`, GitHub's command line, in `cwd`, giving back what it printed. */
export type Gh = (cwd: string, args: readonly string[]) => Promise<string>;

export const gh: Gh = async (cwd, args) =>
  (await run("gh", [...args], { cwd, env: withoutRepository(process.env) })).stdout.trim();

/** The longest description GitHub takes, less room to spare. */
const bodyLength = 60_000;

/** Whether a program couldn't run at all because it isn't installed. */
const isMissing = (error: unknown): boolean =>
  typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT";

/** What a program said went wrong, in a line: its own complaint rather than the command run. */
const complaintOf = (error: unknown): string => {
  const stderr =
    typeof error === "object" && error !== null && "stderr" in error ? String(error.stderr) : "";
  const said =
    stderr.trim().length > 0 ? stderr : String(error instanceof Error ? error.message : error);

  return said.trim().split("\n")[0] ?? said;
};

/** The pull request open for `branch`, or `null` where none is, or `gh` can't tell. */
const openFor = async (checkout: string, branch: string, runGh: Gh): Promise<string | null> => {
  const address = await runGh(checkout, [
    "pr",
    "view",
    branch,
    "--json",
    "url,state",
    "--jq",
    'select(.state == "OPEN") | .url',
  ]).catch((error: unknown) => (isMissing(error) ? Promise.reject(error) : ""));

  return address.length > 0 ? address : null;
};

/**
 * Delivers the work on `branch` as a pull request with `gh`, GitHub's command
 * line, signed in as the person, since Cribbit holds no GitHub sign-in of its
 * own: pushes the branch to `origin`, then opens a pull request for it into
 * the repository's default branch, or finds the one an earlier try opened,
 * which the push has brought up to date. Whatever stops it, the report says,
 * and the branch keeps the work.
 */
export const openPullRequest = async (
  checkout: string,
  branch: string,
  words: PullRequestWords,
  runGit: Git,
  runGh: Gh,
): Promise<Delivered> => {
  const pushRefused = await runGit(checkout, [
    "push",
    "--quiet",
    "origin",
    `refs/heads/${branch}:refs/heads/${branch}`,
  ]).then(
    () => null,
    (error: unknown) => complaintOf(error),
  );

  if (pushRefused !== null) {
    return {
      line: `Couldn't push the branch ${branch} to open a pull request: ${pushRefused}`,
      pullRequest: null,
    };
  }

  const opened = async (): Promise<Delivered> => {
    const open = await openFor(checkout, branch, runGh);

    if (open !== null) {
      return { line: `Pushed it to its pull request, ${open}`, pullRequest: open };
    }

    const printed = await runGh(checkout, [
      "pr",
      "create",
      "--head",
      branch,
      "--title",
      words.title,
      "--body",
      words.body.slice(0, bodyLength),
    ]);
    // `gh` prints the new pull request's address last.
    const address = printed.split("\n").at(-1) ?? printed;

    return { line: `Opened a pull request for it: ${address}`, pullRequest: address };
  };

  return opened().catch((error: unknown) => ({
    line: isMissing(error)
      ? `The branch ${branch} is pushed, but gh, GitHub's command line, isn't installed to open ` +
        "a pull request for it."
      : `The branch ${branch} is pushed, but gh couldn't open a pull request for it: ` +
        complaintOf(error),
    pullRequest: null,
  }));
};
