// @vitest-environment node
import { existsSync, readFileSync } from "node:fs";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { readWorktreeSetup, worktreesOf } from "@punktown/crib/agents";

import { git, terminalMachine } from "./terminalMachine";

let folder = "";
let checkout = "";
let worktrees = "";

const asTester = (cwd: string, args: readonly string[]) =>
  git(cwd, ["-c", "user.name=Test", "-c", "user.email=test@example.com", ...args]);

/** Writes the checkout's setup file. */
const setUpWith = async (setup: unknown) => {
  await mkdir(join(checkout, ".punktown"), { recursive: true });
  await writeFile(join(checkout, ".punktown", "worktrees.json"), JSON.stringify(setup));
};

beforeEach(async () => {
  folder = await realpath(await mkdtemp(join(tmpdir(), "punktown-setup-")));
  checkout = join(folder, "meadow");
  worktrees = join(folder, "worktrees");
  await git(folder, ["init", "-q", "meadow"]);
  await writeFile(join(checkout, "README.md"), "# Meadow\n");
  await writeFile(join(checkout, ".gitignore"), ".env\nnode_modules/\n");
  await git(checkout, ["add", "README.md", ".gitignore"]);
  await asTester(checkout, ["commit", "-qm", "First"]);
  await writeFile(join(checkout, ".env"), "TOKEN=1\n");
});

afterEach(async () => {
  await rm(folder, { recursive: true, force: true });
});

const branches = async () =>
  (await git(checkout, ["branch", "--format=%(refname:short)"])).split("\n");

describe("readWorktreeSetup", () => {
  it("sets nothing up for a checkout with no setup file", async () => {
    expect(await readWorktreeSetup(checkout, terminalMachine)).toEqual({
      copy: [],
      setup: [],
      startFrom: "checkout",
    });
  });

  it.each([
    ["not JSON", "isn't valid JSON"],
    [{ copy: ["../secrets"] }, '"copy" should list paths inside the checkout'],
    [{ setup: "npm ci" }, '"setup" should list commands'],
    [{ startFrom: "tomorrow" }, '"startFrom" should be "checkout" or "remote"'],
  ])("says what's wrong with a file it can't use: %j", async (contents, problem) => {
    await mkdir(join(checkout, ".punktown"));
    await writeFile(
      join(checkout, ".punktown", "worktrees.json"),
      typeof contents === "string" ? contents : JSON.stringify(contents),
    );

    await expect(readWorktreeSetup(checkout, terminalMachine)).rejects.toThrow(problem);
  });
});

// The setup commands are shell commands.
describe.skipIf(process.platform === "win32")("setting up a crewmate's worktree", () => {
  it("copies the files in and runs each command in turn, before the task", async () => {
    await setUpWith({
      copy: [".env", "missing.txt"],
      setup: [
        "mkdir -p node_modules && echo one > node_modules/log",
        "echo two >> node_modules/log",
      ],
    });

    const place = await worktreesOf(
      checkout,
      worktrees,
      terminalMachine,
    )({ id: "s1", title: "Set up" });

    expect(readFileSync(join(place.cwd, ".env"), "utf8")).toBe("TOKEN=1\n");
    expect(readFileSync(join(place.cwd, "node_modules", "log"), "utf8")).toBe("one\ntwo\n");
    // What the setup put there loses nothing when the worktree goes.
    expect(await place.leave()).toBeNull();
    expect(existsSync(place.cwd)).toBe(false);
  });

  it("keeps a worktree whose copied file the agent changed", async () => {
    await setUpWith({ copy: [".env"] });
    const place = await worktreesOf(
      checkout,
      worktrees,
      terminalMachine,
    )({ id: "s2", title: "Changed" });

    await writeFile(join(place.cwd, ".env"), "TOKEN=2\n");

    expect(await place.leave()).toBe(
      `Its work is on the branch punktown/changed-s2, with files git ignores (.env) left in ${place.cwd}.`,
    );
  });

  it("fails the task with what a failed setup printed, taking the worktree away again", async () => {
    await setUpWith({ setup: ["echo the registry is down >&2; exit 3"] });

    await expect(
      worktreesOf(checkout, worktrees, terminalMachine)({ id: "s3", title: "Broken" }),
    ).rejects.toThrow(
      "Setting up the worktree failed: `echo the registry is down >&2; exit 3` exited 3:\nthe registry is down",
    );
    expect(existsSync(join(worktrees, "s3"))).toBe(false);
    expect(await branches()).not.toContain("punktown/broken-s3");
  });

  it("sets up one crewmate at a time, since installs share caches", async () => {
    // Fails if another setup is under way, as installs tripping over each other would.
    await setUpWith({ setup: ["test ! -e ../busy && touch ../busy && sleep 0.2 && rm ../busy"] });
    const places = worktreesOf(checkout, worktrees, terminalMachine);

    const crew = await Promise.all(["c1", "c2", "c3"].map((id) => places({ id, title: "Crew" })));

    expect(crew).toHaveLength(3);
  });

  it("starts the work from the remote's default branch when the checkout says so", async () => {
    const shared = await git(checkout, ["rev-parse", "HEAD"]);

    await git(folder, ["init", "-q", "--bare", "origin.git"]);
    await git(checkout, ["remote", "add", "origin", join(folder, "origin.git")]);
    await git(checkout, ["push", "-q", "origin", "HEAD"]);
    // The person's checkout has moved on, with work no one else has yet.
    await writeFile(join(checkout, "README.md"), "# Meadow, half done\n");
    await asTester(checkout, ["commit", "-qam", "Half done"]);
    await setUpWith({ startFrom: "remote" });

    const place = await worktreesOf(
      checkout,
      worktrees,
      terminalMachine,
    )({ id: "s4", title: "Fresh" });

    expect(await git(place.cwd, ["rev-parse", "HEAD"])).toBe(shared);
  });
});
