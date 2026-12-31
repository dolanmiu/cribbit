// @vitest-environment node
import { existsSync } from "node:fs";
import { mkdtemp, readFile, realpath, rm, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { checkpointsKept, keepCheckpoint, undoIn } from "@punktown/crib/agents";

import { checkoutPlaceOf } from "./checkoutPlace";
import { git, terminalMachine } from "./terminalMachine";

let checkout = "";

/** Runs git as a test author, whatever git config the machine has. */
const asTester = (args: readonly string[]) =>
  git(checkout, ["-c", "user.name=Test", "-c", "user.email=test@example.com", ...args]);

const write = (file: string, text: string) => writeFile(join(checkout, file), text);
const read = (file: string) => readFile(join(checkout, file), "utf8");

beforeEach(async () => {
  checkout = join(await realpath(await mkdtemp(join(tmpdir(), "punktown-undo-"))), "meadow");
  await git(join(checkout, ".."), ["init", "-q", "-b", "main", "meadow"]);
  await write("README.md", "# Meadow\n");
  await write("clock.ts", "export const now = Date.now;\n");
  await write(".gitignore", "node_modules/\n");
  await asTester(["add", "--all"]);
  await asTester(["commit", "-qm", "First"]);
});

afterEach(async () => {
  await rm(join(checkout, ".."), { recursive: true, force: true });
});

const task = { id: "t1abcdef", title: "Fix the clock" };

/** Runs a task in the checkout, doing what `work` does there as its agent would. */
const doTask = async (work: () => Promise<void>, given = task) => {
  const place = await checkoutPlaceOf(checkout)(given);

  await work();
  return place.leave();
};

describe("taking a task's changes back", () => {
  it("puts back what it changed, committed or not, and takes away what it made", async () => {
    const start = await git(checkout, ["rev-parse", "--short", "HEAD"]);

    await doTask(async () => {
      await write("clock.ts", "export const now = () => 0;\n");
      await asTester(["commit", "-qam", "Fix the clock"]);
      await write("README.md", "# Meadow, with a fixed clock\n");
      await write("notes.md", "Clocks are hard.\n");
    });

    expect(await undoIn(checkout, terminalMachine)(task)).toBe(
      `Took back its commit, moving main back to ${start}. Put 3 files back as they were ` +
        "before it: README.md, clock.ts and notes.md.",
    );
    expect(await git(checkout, ["rev-parse", "--short", "HEAD"])).toBe(start);
    expect(await read("clock.ts")).toBe("export const now = Date.now;\n");
    expect(await read("README.md")).toBe("# Meadow\n");
    expect(existsSync(join(checkout, "notes.md"))).toBe(false);
    expect(await git(checkout, ["status", "--porcelain"])).toBe("");
  });

  it("leaves what anyone changed after it, and what the person had changed before", async () => {
    await write("todo.txt", "Buy acorns\n");

    await doTask(async () => {
      await write("clock.ts", "export const now = () => 0;\n");
      await write("README.md", "# Meadow, fixed\n");
    });
    await write("clock.ts", "export const now = () => 1;\n");

    expect(await undoIn(checkout, terminalMachine)(task)).toBe(
      "Put README.md back as it was before it. Left clock.ts as it is, since it changed after " +
        "it finished.",
    );
    expect(await read("README.md")).toBe("# Meadow\n");
    expect(await read("clock.ts")).toBe("export const now = () => 1;\n");
    expect(await read("todo.txt")).toBe("Buy acorns\n");
  });

  it("touches nothing once someone has committed since, and takes work back once", async () => {
    await doTask(() => write("README.md", "# Meadow, fixed\n"));
    await asTester(["commit", "-qam", "Keep the fix"]);

    expect(await undoIn(checkout, terminalMachine)(task)).toBe(
      "The checkout has moved on since it finished, with commits or another branch, so its " +
        "changes are left as they are.",
    );
    expect(await read("README.md")).toBe("# Meadow, fixed\n");

    await doTask(() => write("README.md", "# Meadow, again\n"), { ...task, id: "t2abcdef" });
    await undoIn(checkout, terminalMachine)({ ...task, id: "t2abcdef" });

    expect(await undoIn(checkout, terminalMachine)({ ...task, id: "t2abcdef" })).toMatch(
      /^No checkpoint of the checkout was kept from before it on this computer/,
    );
    expect(await read("README.md")).toBe("# Meadow, fixed\n");
  });

  it("takes back a change that kept a file's size, in the second git last read it", async () => {
    // Git tells such a change by its index being no newer than the file, so both are given one time.
    const stopClock = () =>
      Promise.all(
        ["README.md", ".git/index"].map((file) =>
          utimes(join(checkout, file), new Date("2026-01-01"), new Date("2026-01-01")),
        ),
      );

    // cspell:words trustctime
    await git(checkout, ["config", "core.trustctime", "false"]);
    await stopClock();
    await git(checkout, ["update-index", "--refresh"]);

    await doTask(async () => {
      await write("README.md", "# Forest\n");
      await stopClock();
    });

    expect(await undoIn(checkout, terminalMachine)(task)).toBe(
      "Put README.md back as it was before it.",
    );
    expect(await read("README.md")).toBe("# Meadow\n");
  });

  it("keeps only the latest tasks' checkpoints", async () => {
    for (let at = 0; at <= checkpointsKept; at += 1) {
      await keepCheckpoint(checkout, `task-${at}`, "before", terminalMachine);
    }

    const refs = await git(checkout, ["for-each-ref", "--format=%(refname)", "refs/punktown/"]);

    expect(refs.split("\n")).toHaveLength(checkpointsKept);
  });
});
