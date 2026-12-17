// @vitest-environment node
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { git, worktreesOf } from "./worktrees";

let folder = "";
let checkout = "";
let worktrees = "";

/** Runs git as a test author, whatever git config the machine has. */
const asTester = (cwd: string, args: readonly string[]) =>
  git(cwd, ["-c", "user.name=Test", "-c", "user.email=test@example.com", ...args]);

/** Commits everything tracked in `cwd`. */
const commit = (cwd: string, message: string) => asTester(cwd, ["commit", "-qam", message]);

beforeEach(async () => {
  folder = await realpath(await mkdtemp(join(tmpdir(), "cribbit-crew-")));
  checkout = join(folder, "meadow");
  worktrees = join(folder, "worktrees");
  await git(folder, ["init", "-q", "meadow"]);
  await writeFile(join(checkout, "README.md"), "# Meadow\n");
  await writeFile(join(checkout, ".gitignore"), ".env\nnode_modules/\n");
  await git(checkout, ["add", "README.md", ".gitignore"]);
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

  it("keeps a new file the person's git config hides from status", async () => {
    await git(checkout, ["config", "status.showUntrackedFiles", "no"]);
    const place = await worktreesOf(checkout, worktrees)({ id: "t5", title: "New file" });

    await writeFile(join(place.cwd, "notes.md"), "Everything I found\n");

    expect(await place.leave()).toBe(
      `Its work is on the branch cribbit/new-file-t5, with changes it didn't commit left in ${place.cwd}.`,
    );
    expect(existsSync(join(place.cwd, "notes.md"))).toBe(true);
  });

  it("keeps commits made on a detached HEAD, which no branch holds", async () => {
    const place = await worktreesOf(checkout, worktrees)({ id: "t6", title: "Detached" });

    await git(place.cwd, ["checkout", "-q", "--detach"]);
    await writeFile(join(place.cwd, "README.md"), "# Meadow, detached\n");
    await commit(place.cwd, "Off any branch");

    expect(await place.leave()).toBe(`It left 1 commit no branch holds in ${place.cwd}.`);
    expect(existsSync(place.cwd)).toBe(true);
    expect(await branches()).toEqual([expect.not.stringContaining("cribbit/")]);
  });

  it("keeps files git ignores, but not ones tools make again", async () => {
    const place = await worktreesOf(checkout, worktrees)({ id: "t7", title: "Ignored" });

    await mkdir(join(place.cwd, "node_modules"));
    await writeFile(join(place.cwd, "node_modules", "left-pad.js"), "\n");
    await writeFile(join(place.cwd, ".env"), "TOKEN=1\n");

    expect(await place.leave()).toBe(
      `Its work is on the branch cribbit/ignored-t7, with files git ignores (.env) left in ${place.cwd}.`,
    );
    expect(existsSync(join(place.cwd, ".env"))).toBe(true);

    const tidy = await worktreesOf(checkout, worktrees)({ id: "t8", title: "Installed" });

    await mkdir(join(tidy.cwd, "node_modules"));
    await writeFile(join(tidy.cwd, "node_modules", "left-pad.js"), "\n");

    expect(await tidy.leave()).toBeNull();
    expect(existsSync(tidy.cwd)).toBe(false);
  });

  it("names the branch the agent moved its work to", async () => {
    const place = await worktreesOf(checkout, worktrees)({ id: "t9", title: "Wander" });

    await git(place.cwd, ["switch", "-q", "-c", "my-own-branch"]);
    await writeFile(join(place.cwd, "README.md"), "# Meadow, elsewhere\n");
    await commit(place.cwd, "Elsewhere");

    expect(await place.leave()).toBe("Its work is on the branch my-own-branch.");
    expect(existsSync(place.cwd)).toBe(false);
    expect(await branches()).toContain("my-own-branch");
    expect(await branches()).not.toContain("cribbit/wander-t9");
  });

  it("keeps a worktree git is part-way through an operation in", async () => {
    const place = await worktreesOf(checkout, worktrees)({ id: "t10", title: "Bisect" });

    await git(place.cwd, ["bisect", "start"]);

    expect(await place.leave()).toBe(
      `Its work is on the branch cribbit/bisect-t10, with a bisect under way left in ${place.cwd}.`,
    );
    expect(existsSync(place.cwd)).toBe(true);
  });

  it("says when the agent stashed work, which turns up in the checkout's stash", async () => {
    const place = await worktreesOf(checkout, worktrees)({ id: "t11", title: "Stash" });

    await writeFile(join(place.cwd, "README.md"), "# Meadow, stashed\n");
    await asTester(place.cwd, ["stash", "push", "-q", "-m", "for later"]);

    expect(await place.leave()).toBe("It stashed work too, which is in the checkout's stash list.");
    expect(existsSync(place.cwd)).toBe(false);
    expect(await git(checkout, ["stash", "list"])).toContain("for later");
  });
});
