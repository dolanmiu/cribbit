import { execFile } from "node:child_process";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { answerQuestion, createTaskWrites } from "@cribbit/crib/firestore";
import type { AgentQuestion, TaskDocument } from "@cribbit/models";

import { crittersOf, foundCrib, type Person, signUp, taskOf } from "./emulators";
import { isRunning, marked, type RunningTerminal, startTerminal } from "./terminal";

const run = promisify(execFile);

const git = async (cwd: string, args: readonly string[]): Promise<string> =>
  (
    await run("git", ["-c", "user.name=Sam", "-c", "user.email=sam@example.com", ...args], { cwd })
  ).stdout.trim();

/** Checks `check` until it passes, for what the terminal does in its own time. */
const until = <T>(check: () => Promise<T>, timeout = 60_000): Promise<T> =>
  vi.waitFor(check, { timeout, interval: 250 });

let folder = "";
let checkout = "";
let trail = "";
let configDir = "";
let person: Person;
let cribId = "";
let terminal: RunningTerminal | null = null;
/** The checkout's own critter, which works in the checkout itself. */
let own = "";
/** Its crewmates, each in worktrees of its own. */
let crew: string[] = [];
let order = 0;

const queue = async (critterId: string, title: string): Promise<string> => {
  const id = `task-${(order += 1)}`;

  await createTaskWrites(person.db).queue(cribId, {
    id,
    critterId,
    title,
    order,
    createdBy: person.uid,
  });

  return id;
};

const asked = (critterId: string): Promise<AgentQuestion> =>
  until(async () => {
    const question = (await crittersOf(person, cribId)).get(critterId)?.question ?? null;

    expect(question).not.toBeNull();
    return question as AgentQuestion;
  });

const ended = (taskId: string): Promise<TaskDocument> =>
  until(async () => {
    const task = await taskOf(person, cribId, taskId);

    expect(["done", "failed"]).toContain(task?.state);
    return task as TaskDocument;
  });

/** Waits for a newly started agent to be at work, and says which it is. */
const atWork = async (before: readonly number[]): Promise<number> =>
  until(async () => {
    const waiting = (await marked(trail, "waiting")).filter((pid) => !before.includes(pid));

    expect(waiting).toHaveLength(1);
    return waiting[0];
  });

/** Every agent started so far, and every program they started. */
const startedSoFar = async (): Promise<number[]> => [
  ...(await marked(trail, "agent")),
  ...(await marked(trail, "program")),
];

/** Waits for every agent and program started since `before` to have stopped. */
const allStopped = async (before: readonly number[] = []): Promise<void> => {
  const started = (await startedSoFar()).filter((pid) => !before.includes(pid));

  expect(started.length).toBeGreaterThan(0);
  await until(async () => expect(started.filter(isRunning)).toEqual([]), 15_000);
};

beforeAll(async () => {
  folder = await realpath(await mkdtemp(join(tmpdir(), "cribbit-e2e-")));
  checkout = join(folder, "meadow");
  trail = join(folder, "trail");
  await mkdir(trail);
  await git(folder, ["init", "-q", "-b", "main", "meadow"]);
  await writeFile(join(checkout, "clock.txt"), "ticks\n");
  await git(checkout, ["add", "."]);
  await git(checkout, ["commit", "-qm", "First"]);

  configDir = join(folder, "config");

  person = await signUp(configDir);
  cribId = await foundCrib(person);
  terminal = startTerminal(["--crew", "3", "--no-refresh", "--no-chats"], {
    checkout,
    configDir,
    trail,
  });

  const critters = await until(async () => {
    const moved = await crittersOf(person, cribId);

    expect(moved.size).toBe(3);
    return moved;
  });

  own = [...critters.keys()].find((id) => critters.get(id)?.home === id) ?? "";
  crew = [...critters.keys()].filter((id) => id !== own);
});

afterEach((context) => {
  if (context.task.result?.state === "fail") {
    console.error(`What the terminal printed:\n${terminal?.printed().slice(-4000)}`);
  }
});

afterAll(async () => {
  await terminal?.stop();
  await rm(folder, { recursive: true, force: true });
});

describe("the terminal, with a real agent", () => {
  it("asks before it acts, does the work in the checkout, and leaves nothing running", async () => {
    const running = await startedSoFar();
    const taskId = await queue(own, "Fix the clock");
    const question = await asked(own);

    expect(question.action).toContain("Run the clock's tests");
    expect(question.detail).toContain("node clock.test.js");

    await answerQuestion(person.db, cribId, own, question.id, "once", person.uid);
    const task = await ended(taskId);

    expect(task.state).toBe("done");
    expect(await git(checkout, ["log", "-1", "--format=%s"])).toBe("Fix the clock");
    // What git shows comes first, then what the agent said.
    expect(task.report).toBe(
      `On the branch main, it made 1 commit, up to ${await git(checkout, ["rev-parse", "--short", "HEAD"])}, ` +
        "changing clock.txt.\n\nLooking at the clock. Fixed the clock.",
    );
    await allStopped(running);
  });

  it("runs a crew at once, each crewmate in a worktree of its own, and tidies them away", async () => {
    const running = await startedSoFar();
    const head = await git(checkout, ["rev-parse", "HEAD"]);
    const tasks = await Promise.all(crew.map((critterId) => queue(critterId, "Fix the clock")));

    await Promise.all(
      crew.map(async (critterId) => {
        const question = await asked(critterId);

        await answerQuestion(person.db, cribId, critterId, question.id, "once", person.uid);
      }),
    );
    const done = await Promise.all(tasks.map(ended));

    const branches = (
      await git(checkout, ["branch", "--list", "cribbit/*", "--format=%(refname:short)"])
    ).split("\n");

    expect(branches).toHaveLength(2);
    for (const branch of branches) {
      expect(await git(checkout, ["rev-list", "--count", `${head}..${branch}`])).toBe("1");
    }
    // Each was made in a worktree of its own, so no two are the same commit.
    const heads = await Promise.all(branches.map((branch) => git(checkout, ["rev-parse", branch])));

    expect(new Set(heads).size).toBe(2);
    // Each report names its own branch, with the commit git shows on it.
    expect(done.map(({ state }) => state)).toEqual(["done", "done"]);
    expect(done.map(({ report }) => report).sort()).toEqual(
      (
        await Promise.all(
          branches.map(
            async (branch) =>
              `Its work is on the branch ${branch} (1 commit, up to ` +
              `${await git(checkout, ["rev-parse", "--short", branch])}, changing clock.txt).` +
              "\n\nLooking at the clock. Fixed the clock.",
          ),
        )
      ).sort(),
    );
    // The worktrees are gone, and the checkout is as the crew found it.
    expect(await git(checkout, ["worktree", "list", "--porcelain"])).not.toMatch(/\nworktree /);
    expect(await git(checkout, ["rev-parse", "HEAD"])).toBe(head);
    expect(await git(checkout, ["status", "--porcelain"])).toBe("");
    await allStopped(running);
  });

  it("hands someone's message to the agent at work", async () => {
    const running = await startedSoFar();
    const before = await marked(trail, "waiting");
    const taskId = await queue(own, "Keep watch");

    await atWork(before);
    expect(
      await createTaskWrites(person.db).tell(cribId, taskId, {
        text: "Use the v2 API instead.",
        uid: person.uid,
      }),
    ).toBe(true);
    const task = await ended(taskId);

    expect(task.state).toBe("done");
    expect(task.report).toContain("Heard: Use the v2 API instead.");
    await allStopped(running);
  });

  it("stops the agent, and what it started, when someone asks", async () => {
    const running = await startedSoFar();
    const before = await marked(trail, "waiting");
    const taskId = await queue(own, "Keep watch again");

    await atWork(before);
    await createTaskWrites(person.db).askToStop(cribId, taskId, person.uid);
    const task = await ended(taskId);

    expect(task.state).toBe("failed");
    expect(task.report).toMatch(/^Stopped before it finished/);
    await allStopped(running);
  });

  it("leaves nothing running once it's closed", async () => {
    const code = await terminal?.stop();

    terminal = null;
    expect(code).toBe(0);
    await allStopped();
  });

  it("leaves nothing running when it's killed outright, mid-task", async () => {
    const running = await startedSoFar();
    const before = await marked(trail, "waiting");

    terminal = startTerminal(["--no-refresh", "--no-chats"], { checkout, configDir, trail });
    await queue(own, "Keep watch until killed");
    await atWork(before);
    await terminal.kill();
    terminal = null;

    await allStopped(running);
  });
});
