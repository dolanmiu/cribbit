// @vitest-environment node
import { existsSync } from "node:fs";
import { mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { git, worktreesOf } from "./worktrees";

let folder = "";
let checkout = "";
let worktrees = "";

/** Commits everything in `cwd` as a test author, whatever git config the machine has. */
const commit = (cwd: string, message: string) =>
  git(cwd, [
    "-c",
    "user.name=Test",
    "-c",
    "user.email=test@example.com",
    "commit",
    "-qam",
    message,
  ]);

beforeEach(async () => {
  folder = await realpath(await mkdtemp(join(tmpdir(), "cribbit-crew-")));
  checkout = join(folder, "meadow");
  worktrees = join(folder, "worktrees");
  await git(folder, ["init", "-q", "meadow"]);
  await writeFile(join(checkout, "README.md"), "# Meadow\n");
  await git(checkout, ["add", "README.md"]);
  await commit(checkout, "First");
});

afterEach(async () => {
  await rm(folder, { recursive: true, force: true });
});

const branches = async () =>
  (await git(checkout, ["branch", "--format=%(refname:short)"])).split("\n");

describe("worktreesOf", () => {
  it("gives each task a worktree on a branch of its own, keeping the branch it committed to", async () => {
    const place = await worktreesOf(
      checkout,
      worktrees,
    )({ id: "t1abcdef99", title: "Fix the flaky test!" });

    expect(place.cwd).toBe(join(worktrees, "t1abcdef99"));
    expect(place.brief).toContain("cribbit/fix-the-flaky-test-t1abcdef");
    expect(await git(place.cwd, ["branch", "--show-current"])).toBe(
      "cribbit/fix-the-flaky-test-t1abcdef",
    );

    await writeFile(join(place.cwd, "README.md"), "# Meadow, fixed\n");
    await commit(place.cwd, "Fix it");

    expect(await place.leave()).toBe(
      "Its work is on the branch cribbit/fix-the-flaky-test-t1abcdef.",
    );
    expect(existsSync(place.cwd)).toBe(false);
    expect(await branches()).toContain("cribbit/fix-the-flaky-test-t1abcdef");
  });

  it("tidies away a task that changed nothing, branch and all", async () => {
    const place = await worktreesOf(checkout, worktrees)({ id: "t2", title: "Look around" });

    expect(await place.leave()).toBeNull();
    expect(existsSync(place.cwd)).toBe(false);
    expect(await branches()).toEqual([expect.not.stringContaining("cribbit/")]);
  });

  it("keeps a worktree with changes left uncommitted, and says where", async () => {
    const place = await worktreesOf(checkout, worktrees)({ id: "t3", title: "Half a fix" });

    await writeFile(join(place.cwd, "README.md"), "# Meadow, half fixed\n");

    expect(await place.leave()).toBe(
      `Its work is on the branch cribbit/half-a-fix-t3, with changes it didn't commit left in ${place.cwd}.`,
    );
    expect(existsSync(place.cwd)).toBe(true);
  });

  it("leaves the checkout itself as it was", async () => {
    await worktreesOf(checkout, worktrees)({ id: "t4", title: "Elsewhere" });

    expect(await git(checkout, ["status", "--porcelain"])).toBe("");
    expect(await git(checkout, ["branch", "--show-current"])).not.toContain("cribbit/");
  });
});
