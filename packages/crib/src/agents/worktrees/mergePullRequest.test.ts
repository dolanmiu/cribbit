// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

import type { Gh } from "./machine";
import { mergeIn } from "./mergePullRequest";

const task = { id: "t1abcdef99", title: "Tidy the README" };
const branch = "punktown/tidy-the-readme-t1abcdef";
const address = "https://github.com/meadow/meadow/pull/7";

/**
 * A `gh` that answers as GitHub would for a repository letting pull requests
 * be merged `allowed` ways, with the task's pull request `state`, or none.
 * Merging it merges it, or queues it in a repository with a merge queue.
 */
const fakeGh = (
  given: "OPEN" | "CLOSED" | "MERGED" | null,
  allowed: { merge?: boolean; squash?: boolean; rebase?: boolean } = { merge: true },
  queue = false,
) => {
  let state = given;

  return vi.fn<Gh>(async (_cwd, args) => {
    if (args[0] === "pr" && args[1] === "merge") {
      state = queue ? "OPEN" : "MERGED";
    }

    if (args[0] === "pr" && args[1] === "view" && args.includes("--jq")) {
      return state ?? "";
    }

    if (args[0] === "pr" && args[1] === "view") {
      return state === null
        ? Promise.reject(
            Object.assign(new Error("Command failed"), {
              stderr: `no pull requests found for branch "${branch}"\n`,
            }),
          )
        : JSON.stringify({ url: address, state });
    }

    if (args[0] === "repo") {
      return JSON.stringify({
        mergeCommitAllowed: allowed.merge ?? false,
        squashMergeAllowed: allowed.squash ?? false,
        rebaseMergeAllowed: allowed.rebase ?? false,
      });
    }

    return "";
  });
};

describe("merging a task's pull request", () => {
  it("merges the pull request for the task's branch the repository's first way", async () => {
    const gh = fakeGh("OPEN", { squash: true, rebase: true });

    expect(await mergeIn("/work/meadow", { gh })(task)).toBe(`Merged its pull request: ${address}`);
    expect(gh).toHaveBeenCalledWith("/work/meadow", ["pr", "view", branch, "--json", "url,state"]);
    expect(gh).toHaveBeenCalledWith("/work/meadow", ["pr", "merge", address, "--squash"]);
  });

  it("says when a merge queue took it rather than merging it now", async () => {
    expect(await mergeIn("/work/meadow", { gh: fakeGh("OPEN", { merge: true }, true) })(task)).toBe(
      `Its pull request is queued to merge: ${address}`,
    );
  });

  it("leaves one already merged or closed as it is", async () => {
    const merged = fakeGh("MERGED");
    const closed = fakeGh("CLOSED");

    expect(await mergeIn("/work/meadow", { gh: merged })(task)).toBe(
      `Its pull request was merged already: ${address}`,
    );
    expect(await mergeIn("/work/meadow", { gh: closed })(task)).toBe(
      `Its pull request was closed, so it's left unmerged: ${address}`,
    );
    expect([...merged.mock.calls, ...closed.mock.calls]).toHaveLength(2);
  });

  it("says when no pull request for its branch can be found", async () => {
    expect(await mergeIn("/work/meadow", { gh: fakeGh(null) })(task)).toBe(
      `No pull request for its branch, ${branch}, could be found to merge: ` +
        `no pull requests found for branch "${branch}"`,
    );
  });

  it("fails as gh does when it isn't installed, or GitHub refuses the merge", async () => {
    const missing = Object.assign(new Error("spawn gh ENOENT"), { code: "ENOENT" });
    const refused = new Error("Pull request #7 is not mergeable");
    const refusing = vi.fn<Gh>(async (cwd, args) =>
      args[1] === "merge" ? Promise.reject(refused) : fakeGh("OPEN")(cwd, args),
    );

    await expect(
      mergeIn("/work/meadow", { gh: vi.fn<Gh>(async () => Promise.reject(missing)) })(task),
    ).rejects.toBe(missing);
    await expect(mergeIn("/work/meadow", { gh: refusing })(task)).rejects.toBe(refused);
  });
});
