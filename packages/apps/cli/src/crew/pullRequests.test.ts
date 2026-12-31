// @vitest-environment node
import { mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { type Gh, worktreesOf } from "@punktown/crib/agents";

import { git, terminalMachine } from "./terminalMachine";

let folder = "";
let checkout = "";
let origin = "";

/** Runs git as a test author, whatever git config the machine has. */
const asTester = (cwd: string, args: readonly string[]) =>
  git(cwd, ["-c", "user.name=Test", "-c", "user.email=test@example.com", ...args]);

/** Changes the README in `cwd` and commits it. */
const changeReadme = async (cwd: string, words: string) => {
  await writeFile(join(cwd, "README.md"), `# ${words}\n`);
  await asTester(cwd, ["commit", "-qam", words]);
};

beforeEach(async () => {
  folder = await realpath(await mkdtemp(join(tmpdir(), "punktown-pulls-")));
  checkout = join(folder, "meadow");
  origin = join(folder, "origin.git");
  await git(folder, ["init", "-q", "--bare", "-b", "main", "origin.git"]);
  await git(folder, ["init", "-q", "-b", "main", "meadow"]);
  await writeFile(join(checkout, "README.md"), "# Meadow\n");
  await git(checkout, ["add", "README.md"]);
  await asTester(checkout, ["commit", "-qm", "First"]);
  await git(checkout, ["remote", "add", "origin", origin]);
  await git(checkout, ["push", "-q", "-u", "origin", "main"]);
});

afterEach(async () => {
  await rm(folder, { recursive: true, force: true });
});

/** A `gh` that answers as GitHub would for a repository with `open` pull requests, by branch. */
const fakeGh = (open: Record<string, string> = {}) =>
  vi.fn<Gh>(async (_cwd, args) => {
    if (args[1] === "view") {
      const address = open[args[2]];

      return address === undefined ? Promise.reject(new Error("no pull requests found")) : address;
    }

    return "Creating pull request\nhttps://github.com/meadow/meadow/pull/7";
  });

const task = { id: "t1abcdef99", title: "Tidy the README", pullRequest: true };
const branch = "punktown/tidy-the-readme-t1abcdef";
const words = { title: "Tidy the README", body: "Tidied the README's heading." };

describe("delivering a crewmate's work as a pull request", () => {
  it("pushes its branch and opens a pull request, telling the agent so first", async () => {
    const gh = fakeGh();
    const place = await worktreesOf(checkout, join(folder, "worktrees"), {
      ...terminalMachine,
      gh,
    })(task);

    expect(place.brief).toContain("your branch is pushed and opened as a pull request");

    await changeReadme(place.cwd, "Meadow, tidied");
    await place.leave();

    expect(await place.deliver?.(words)).toEqual({
      line: "Opened a pull request for it: https://github.com/meadow/meadow/pull/7",
      pullRequest: "https://github.com/meadow/meadow/pull/7",
    });
    expect(await git(origin, ["rev-parse", branch])).toBe(
      await git(checkout, ["rev-parse", branch]),
    );
    expect(gh).toHaveBeenLastCalledWith(checkout, [
      "pr",
      "create",
      "--head",
      branch,
      "--title",
      "Tidy the README",
      "--body",
      "Tidied the README's heading.",
    ]);
  });

  it("starts from what the remote has, so the pull request holds only the task's work", async () => {
    await changeReadme(checkout, "Meadow, half done");
    const place = await worktreesOf(checkout, join(folder, "worktrees"), {
      ...terminalMachine,
      gh: fakeGh(),
    })(task);

    expect(await git(place.cwd, ["rev-parse", "HEAD"])).toBe(
      await git(origin, ["rev-parse", "main"]),
    );
  });

  it("brings the pull request an earlier try opened up to date, rather than opening another", async () => {
    const gh = fakeGh({ [branch]: "https://github.com/meadow/meadow/pull/3" });
    const place = await worktreesOf(checkout, join(folder, "worktrees"), {
      ...terminalMachine,
      gh,
    })(task);

    await changeReadme(place.cwd, "Meadow, tidied again");
    await place.leave();

    expect(await place.deliver?.(words)).toEqual({
      line: "Pushed it to its pull request, https://github.com/meadow/meadow/pull/3",
      pullRequest: "https://github.com/meadow/meadow/pull/3",
    });
    expect(gh.mock.calls.map(([, args]) => args[1])).toEqual(["view"]);
  });

  it("says why no pull request was opened, keeping the work on its branch", async () => {
    const missing = vi.fn<Gh>(async () =>
      Promise.reject(Object.assign(new Error("spawn gh ENOENT"), { code: "ENOENT" })),
    );
    const unsure = await worktreesOf(checkout, join(folder, "worktrees"), {
      ...terminalMachine,
      gh: missing,
    })(task);
    const idle = await worktreesOf(checkout, join(folder, "idle"), {
      ...terminalMachine,
      gh: fakeGh(),
    })({ ...task, id: "t2abcdef99" });

    await changeReadme(unsure.cwd, "Meadow, tidied");
    await unsure.leave();
    await idle.leave();

    expect((await unsure.deliver?.(words))?.line).toBe(
      `The branch ${branch} is pushed, but gh, GitHub's command line, isn't installed to open a ` +
        "pull request for it.",
    );
    expect(await idle.deliver?.(words)).toEqual({
      line: "It committed nothing on the branch punktown/tidy-the-readme-t2abcdef, so there's no pull request to open.",
      pullRequest: null,
    });
  });

  it("says so where the branch couldn't be pushed", async () => {
    const place = await worktreesOf(checkout, join(folder, "worktrees"), {
      ...terminalMachine,
      gh: fakeGh(),
    })(task);

    await changeReadme(place.cwd, "Meadow, tidied");
    await place.leave();
    await rm(origin, { recursive: true, force: true });

    expect((await place.deliver?.(words))?.line).toMatch(
      new RegExp(`^Couldn't push the branch ${branch} to open a pull request: .+`),
    );
  });
});
