// @vitest-environment node
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { type Git, worktreesOf } from "@punktown/crib/agents";

import { git, terminalMachine } from "./terminalMachine";

let folder = "";
let checkout = "";
let worktrees = "";

/** Runs git as a test author, whatever git config the machine has. */
const asTester = (cwd: string, args: readonly string[]) =>
  git(cwd, ["-c", "user.name=Test", "-c", "user.email=test@example.com", ...args]);

/** Commits everything tracked in `cwd`. */
const commit = (cwd: string, message: string) => asTester(cwd, ["commit", "-qam", message]);

beforeEach(async () => {
  folder = await realpath(await mkdtemp(join(tmpdir(), "punktown-crew-")));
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

/** What a report says of `branch`'s one commit, changing `file`. */
const oneCommit = async (branch: string, file = "README.md") =>
  `${branch} (1 commit, up to ${await git(checkout, ["rev-parse", "--short", branch])}, changing ${file})`;

const branches = async () =>
  (await git(checkout, ["branch", "--format=%(refname:short)"])).split("\n");

describe("worktreesOf", () => {
  it("gives each task a worktree on a branch of its own, keeping the branch it committed to", async () => {
    const place = await worktreesOf(
      checkout,
      worktrees,
      terminalMachine,
    )({ id: "t1abcdef99", title: "Fix the flaky test!" });

    expect(place.cwd).toBe(join(worktrees, "t1abcdef99"));
    expect(place.brief).toContain("punktown/fix-the-flaky-test-t1abcdef");
    expect(await git(place.cwd, ["branch", "--show-current"])).toBe(
      "punktown/fix-the-flaky-test-t1abcdef",
    );

    await writeFile(join(place.cwd, "README.md"), "# Meadow, fixed\n");
    await commit(place.cwd, "Fix it");

    const said = `Its work is on the branch ${await oneCommit("punktown/fix-the-flaky-test-t1abcdef")}.`;

    expect(await place.leave()).toBe(said);
    expect(existsSync(place.cwd)).toBe(false);
    expect(await branches()).toContain("punktown/fix-the-flaky-test-t1abcdef");
  });

  it("tidies away a task that changed nothing, branch and all", async () => {
    const place = await worktreesOf(
      checkout,
      worktrees,
      terminalMachine,
    )({ id: "t2", title: "Look around" });

    expect(await place.leave()).toBeNull();
    expect(existsSync(place.cwd)).toBe(false);
    expect(await branches()).toEqual([expect.not.stringContaining("punktown/")]);
  });

  it("keeps a worktree with changes left uncommitted, and says where", async () => {
    const place = await worktreesOf(
      checkout,
      worktrees,
      terminalMachine,
    )({ id: "t3", title: "Half a fix" });

    await writeFile(join(place.cwd, "README.md"), "# Meadow, half fixed\n");

    expect(await place.leave()).toBe(
      `Its work is on the branch punktown/half-a-fix-t3, with changes it didn't commit (README.md) left in ${place.cwd}.`,
    );
    expect(existsSync(place.cwd)).toBe(true);
  });

  it("leaves the checkout itself as it was", async () => {
    await worktreesOf(checkout, worktrees, terminalMachine)({ id: "t4", title: "Elsewhere" });

    expect(await git(checkout, ["status", "--porcelain"])).toBe("");
    expect(await git(checkout, ["branch", "--show-current"])).not.toContain("punktown/");
  });

  it("keeps a new file the person's git config hides from status", async () => {
    await git(checkout, ["config", "status.showUntrackedFiles", "no"]);
    const place = await worktreesOf(
      checkout,
      worktrees,
      terminalMachine,
    )({ id: "t5", title: "New file" });

    await writeFile(join(place.cwd, "notes.md"), "Everything I found\n");

    expect(await place.leave()).toBe(
      `Its work is on the branch punktown/new-file-t5, with changes it didn't commit (notes.md) left in ${place.cwd}.`,
    );
    expect(existsSync(join(place.cwd, "notes.md"))).toBe(true);
  });

  it("keeps commits made on a detached HEAD, which no branch holds", async () => {
    const place = await worktreesOf(
      checkout,
      worktrees,
      terminalMachine,
    )({ id: "t6", title: "Detached" });

    await git(place.cwd, ["checkout", "-q", "--detach"]);
    await writeFile(join(place.cwd, "README.md"), "# Meadow, detached\n");
    await commit(place.cwd, "Off any branch");

    expect(await place.leave()).toBe(`It left 1 commit no branch holds in ${place.cwd}.`);
    expect(existsSync(place.cwd)).toBe(true);
    expect(await branches()).toEqual([expect.not.stringContaining("punktown/")]);
  });

  it("keeps files git ignores, but not ones tools make again", async () => {
    const place = await worktreesOf(
      checkout,
      worktrees,
      terminalMachine,
    )({ id: "t7", title: "Ignored" });

    await mkdir(join(place.cwd, "node_modules"));
    await writeFile(join(place.cwd, "node_modules", "left-pad.js"), "\n");
    await writeFile(join(place.cwd, ".env"), "TOKEN=1\n");

    expect(await place.leave()).toBe(
      `Its work is on the branch punktown/ignored-t7, with files git ignores (.env) left in ${place.cwd}.`,
    );
    expect(existsSync(join(place.cwd, ".env"))).toBe(true);

    const tidy = await worktreesOf(
      checkout,
      worktrees,
      terminalMachine,
    )({ id: "t8", title: "Installed" });

    await mkdir(join(tidy.cwd, "node_modules"));
    await writeFile(join(tidy.cwd, "node_modules", "left-pad.js"), "\n");

    expect(await tidy.leave()).toBeNull();
    expect(existsSync(tidy.cwd)).toBe(false);
  });

  it("names the branch the agent moved its work to", async () => {
    const place = await worktreesOf(
      checkout,
      worktrees,
      terminalMachine,
    )({ id: "t9", title: "Wander" });

    await git(place.cwd, ["switch", "-q", "-c", "my-own-branch"]);
    await writeFile(join(place.cwd, "README.md"), "# Meadow, elsewhere\n");
    await commit(place.cwd, "Elsewhere");

    const said = `Its work is on the branch ${await oneCommit("my-own-branch")}.`;

    expect(await place.leave()).toBe(said);
    expect(existsSync(place.cwd)).toBe(false);
    expect(await branches()).toContain("my-own-branch");
    expect(await branches()).not.toContain("punktown/wander-t9");
  });

  it("keeps a worktree git is part-way through an operation in", async () => {
    const place = await worktreesOf(
      checkout,
      worktrees,
      terminalMachine,
    )({ id: "t10", title: "Bisect" });

    await git(place.cwd, ["bisect", "start"]);

    expect(await place.leave()).toBe(
      `Its work is on the branch punktown/bisect-t10, with a bisect under way left in ${place.cwd}.`,
    );
    expect(existsSync(place.cwd)).toBe(true);
  });

  it("says when the agent stashed work, which turns up in the checkout's stash", async () => {
    const place = await worktreesOf(
      checkout,
      worktrees,
      terminalMachine,
    )({ id: "t11", title: "Stash" });

    await writeFile(join(place.cwd, "README.md"), "# Meadow, stashed\n");
    await asTester(place.cwd, ["stash", "push", "-q", "-m", "for later"]);

    expect(await place.leave()).toBe("It stashed work too, which is in the checkout's stash list.");
    expect(existsSync(place.cwd)).toBe(false);
    expect(await git(checkout, ["stash", "list"])).toContain("for later");
  });

  it("runs the crew's git commands one at a time, as a crew starting together would race", async () => {
    let running = 0;
    let most = 0;
    const counted: Git = async (cwd, args) => {
      running += 1;
      most = Math.max(most, running);

      try {
        return await git(cwd, args);
      } finally {
        running -= 1;
      }
    };
    const places = worktreesOf(checkout, worktrees, { ...terminalMachine, git: counted });
    const crew = await Promise.all(
      Array.from({ length: 6 }, (_, index) => places({ id: `c${index}`, title: "Crew" })),
    );

    await Promise.all(crew.map((place) => place.leave()));

    expect(most).toBe(1);
    expect(crew.every((place) => !existsSync(place.cwd))).toBe(true);
  });

  it("tries again a command that found the checkout busy, but no other", async () => {
    let failed = false;
    const busyOnce: Git = async (cwd, args) => {
      if (args[0] === "worktree" && args[1] === "add" && !failed) {
        failed = true;
        throw new Error("fatal: failed to read .git/worktrees/c4/commondir: Undefined error: 0");
      }

      return git(cwd, args);
    };

    const place = await worktreesOf(checkout, worktrees, { ...terminalMachine, git: busyOnce })({
      id: "t12",
      title: "Busy",
    });

    expect(failed).toBe(true);
    expect(existsSync(place.cwd)).toBe(true);

    const broken: Git = async (cwd, args) => {
      if (args[0] === "worktree") {
        throw new Error("fatal: invalid reference: nowhere");
      }

      return git(cwd, args);
    };

    await expect(
      worktreesOf(checkout, worktrees, { ...terminalMachine, git: broken })({
        id: "t13",
        title: "Broken",
      }),
    ).rejects.toThrow("invalid reference");
  });

  it("takes a task up again on the branch an earlier try committed to", async () => {
    const places = worktreesOf(checkout, worktrees, terminalMachine);
    const first = await places({ id: "t14", title: "Again" });

    await writeFile(join(first.cwd, "README.md"), "# Meadow, first try\n");
    await commit(first.cwd, "First try");
    await first.leave();

    const second = await places({ id: "t14", title: "Again" });

    expect(second.brief).toContain("the branch punktown/again-t14, where an earlier try");
    expect(await git(second.cwd, ["branch", "--show-current"])).toBe("punktown/again-t14");
    const said = `Its work is on the branch ${await oneCommit("punktown/again-t14")}.`;

    expect(await second.leave()).toBe(said);
  });

  it("carries on in the worktree an earlier try kept, with its work still there", async () => {
    const places = worktreesOf(checkout, worktrees, terminalMachine);
    const first = await places({ id: "t15", title: "Unfinished" });

    await writeFile(join(first.cwd, "notes.md"), "Half done\n");
    await first.leave();

    const second = await places({ id: "t15", title: "Unfinished" });

    expect(second.cwd).toBe(first.cwd);
    expect(existsSync(join(second.cwd, "notes.md"))).toBe(true);
  });

  it("tells the crewmate what it shares with the rest, and to leave it be", async () => {
    const place = await worktreesOf(
      checkout,
      worktrees,
      terminalMachine,
    )({ id: "t16", title: "Share" });

    expect(place.brief).toContain("its other worktrees and branches, its stash");
    expect(place.brief).toContain("don't `cd` out of this worktree");
    expect(place.brief).toContain("ask the person");
  });

  it("says so when the checkout itself moved while a crewmate worked", async () => {
    const was = await git(checkout, ["branch", "--show-current"]);
    const place = await worktreesOf(
      checkout,
      worktrees,
      terminalMachine,
    )({ id: "t17", title: "Moved" });

    await git(checkout, ["switch", "-q", "-c", "elsewhere"]);

    expect(await place.leave()).toBe(
      `While it worked, the checkout itself moved from the branch ${was} to the branch elsewhere.`,
    );
  });

  it("leaves be a worktree something else removed, and says so", async () => {
    const place = await worktreesOf(
      checkout,
      worktrees,
      terminalMachine,
    )({ id: "t18", title: "Removed" });

    await writeFile(join(place.cwd, "README.md"), "# Meadow, removed\n");
    await commit(place.cwd, "Before it went");
    await git(checkout, ["worktree", "remove", "--force", place.cwd]);

    const said =
      `Its work is on the branch ${await oneCommit("punktown/removed-t18")}. ` +
      `Its worktree in ${place.cwd} was removed while it worked.`;

    expect(await place.leave()).toBe(said);
    expect(await branches()).toContain("punktown/removed-t18");
  });

  it("works in the checkout it was given, whatever repository the terminal's git points at", async () => {
    await git(folder, ["init", "-q", "other"]);
    process.env.GIT_DIR = join(folder, "other", ".git");

    try {
      const place = await worktreesOf(
        checkout,
        worktrees,
        terminalMachine,
      )({ id: "t19", title: "Here" });

      expect(await git(place.cwd, ["branch", "--show-current"])).toBe("punktown/here-t19");
    } finally {
      delete process.env.GIT_DIR;
    }

    expect(await branches()).toContain("punktown/here-t19");
  });
});
