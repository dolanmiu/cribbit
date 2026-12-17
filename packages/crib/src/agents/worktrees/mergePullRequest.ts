import type { MergeWork } from "../merging";
import { branchOf } from "./branches";
import type { Machine } from "./machine";
import { complaintOf, isMissing } from "./pullRequests";

/** A pull request as `gh pr view` tells of it. */
type PullRequestFacts = { readonly url: string; readonly state: "OPEN" | "CLOSED" | "MERGED" };

/** Which ways the repository lets a pull request be merged, as `gh repo view` tells of them. */
type MergeMethods = {
  readonly mergeCommitAllowed: boolean;
  readonly squashMergeAllowed: boolean;
  readonly rebaseMergeAllowed: boolean;
};

/** The repository's own ways of merging, in the order GitHub offers them. */
const methods = [
  ["mergeCommitAllowed", "--merge"],
  ["squashMergeAllowed", "--squash"],
  ["rebaseMergeAllowed", "--rebase"],
] as const;

/**
 * Merges the pull request a task's work was delivered in, with `gh` signed
 * in as the person, as they would on GitHub: the repository's first way of
 * merging, in GitHub's order, and with its branch left where it is. GitHub
 * refuses a merge its checks or reviews still hold up, or that conflicts,
 * and the answer says so in its own words, leaving the pull request open;
 * a repository with a merge queue queues it, and the answer says that.
 * A pull request someone already merged, or closed, is left as it is.
 */
export const mergeIn =
  (checkout: string, machine: Pick<Machine, "gh">): MergeWork =>
  async (task) => {
    const branch = branchOf(task);
    const facts = await machine
      .gh(checkout, ["pr", "view", branch, "--json", "url,state"])
      .then((printed) => JSON.parse(printed) as PullRequestFacts)
      .catch((error: unknown) => (isMissing(error) ? Promise.reject(error) : complaintOf(error)));

    if (typeof facts === "string") {
      return `No pull request for its branch, ${branch}, could be found to merge: ${facts}`;
    }

    if (facts.state === "MERGED") {
      return `Its pull request was merged already: ${facts.url}`;
    }

    if (facts.state === "CLOSED") {
      return `Its pull request was closed, so it's left unmerged: ${facts.url}`;
    }

    const allowed = JSON.parse(
      await machine.gh(checkout, [
        "repo",
        "view",
        "--json",
        methods.map(([name]) => name).join(","),
      ]),
    ) as MergeMethods;
    const method = methods.find(([name]) => allowed[name])?.[1] ?? "--merge";

    await machine.gh(checkout, ["pr", "merge", facts.url, method]);

    // A repository with a merge queue takes the pull request into it rather than merging it now.
    const state = await machine
      .gh(checkout, ["pr", "view", facts.url, "--json", "state", "--jq", ".state"])
      .catch(() => "MERGED");

    return state === "MERGED"
      ? `Merged its pull request: ${facts.url}`
      : `Its pull request is queued to merge: ${facts.url}`;
  };

/** What came of a merge that couldn't be made, in a line. */
export const mergeRefused = (error: unknown): string =>
  isMissing(error)
    ? "gh, GitHub's command line, isn't installed on this computer to merge its pull request."
    : `Its pull request wasn't merged: ${complaintOf(error)}`;
