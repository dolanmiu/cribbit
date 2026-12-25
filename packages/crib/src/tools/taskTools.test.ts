// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

import type { Household, HouseholdCritter, NewTask } from "../firestore";
import type { QueuedTask, StoredRunner } from "../runningCrib";
import {
  boardsInMemory,
  connectAgent,
  hiresInMemory,
  memoriesInMemory,
  sheetsInMemory,
} from "./agentClient.test-utils";
import { createCribTools } from "./cribTools";
import { sharingLimits } from "./taskTools";

const nowMs = Date.now();

const critter = (id: string, home: string | null = `${id}-home`): HouseholdCritter => ({
  id,
  name: id,
  species: "frog",
  home,
  status: "complete",
});

const fernsRunner: StoredRunner = {
  id: "ferns-runner",
  uid: "sam",
  displayName: "Sam",
  kind: "cli",
  home: "fern-home",
  capacity: 1,
  startedAtMs: nowMs - 60_000,
  heartbeatAtMs: nowMs - 5_000,
};

const waiting = (id: string, critterId: string, order: number): QueuedTask => ({
  id,
  critterId,
  title: `Task ${id}`,
  state: "queued",
  order,
  updatedAtMs: nowMs,
  report: null,
  review: null,
  followUpOf: null,
  queuedBy: null,
  message: null,
  stop: null,
  after: [],
  spent: null,
  agent: null,
  scout: false,
  pullRequest: false,
  undo: null,
  merge: null,
  session: null,
});

/** The crib's tools for pip's agent, on a household kept in memory whose queue grows as they add to it. */
const connect = async (start: Partial<Household> = {}) => {
  let tasks: QueuedTask[] = [...(start.tasks ?? [])];
  const queued: NewTask[] = [];
  let made = 0;
  const { call } = await connectAgent(
    createCribTools({
      cribId: "crib-1",
      critterId: "pip",
      uid: "uid-1",
      store: { read: vi.fn(async () => ({ furniture: [], hooks: [] })), setHook: vi.fn() },
      keepsakes: { read: vi.fn(), leave: vi.fn(), taskInHand: vi.fn() },
      boards: boardsInMemory(),
      sheets: sheetsInMemory(),
      memories: memoriesInMemory(),
      household: {
        read: async () => ({
          critters: [critter("pip"), critter("fern"), critter("sample", null)],
          runners: [fernsRunner],
          holders: new Map([["fern", fernsRunner.id]]),
          briefs: [],
          hires: [],
          ...start,
          tasks,
        }),
      },
      hires: hiresInMemory(),
      tasks: {
        queue: async (_cribId, task) => {
          queued.push(task);
          tasks = [...tasks, { ...waiting(task.id, task.critterId, task.order), ...task }];
        },
      },
      newId: () => `t${(made += 1)}`,
    }),
  );
  const text = async (name: string, args: Record<string, unknown> = {}) =>
    (await call(name, args)).content[0].text;

  return { call, text, queued };
};

describe("the task tools", () => {
  it("lists the household's critters, who runs them and what each has on", async () => {
    const { text } = await connect({ tasks: [waiting("a", "fern", 2), waiting("b", "fern", 1)] });
    const critters = JSON.parse(await text("list_critters")) as Record<string, unknown>[];

    expect(critters).toEqual([
      expect.objectContaining({ critter_id: "pip", you: true, takes_tasks: true, run_by: null }),
      expect.objectContaining({
        critter_id: "fern",
        you: false,
        run_by: "Sam",
        working_on: null,
        waiting: ["Task b", "Task a"],
      }),
      expect.objectContaining({ critter_id: "sample", takes_tasks: false }),
    ]);
  });

  it("says what each critter is there for, as whoever runs it describes it", async () => {
    const described = (critterId: string, writtenBy: string, prompt: string) => ({
      critterId,
      writtenBy,
      prompt,
      workstation: "writing-desk" as const,
    });
    const about = async (briefs: Household["briefs"]) =>
      (
        JSON.parse(await (await connect({ briefs })).text("list_critters")) as { about: string }[]
      ).map((each) => each.about);

    // Sam runs Fern, and nobody runs Pip just now.
    expect(
      await about([
        described("fern", "sam", " You look after the bills. "),
        described("pip", "dolan", "You plan the week."),
      ]),
    ).toEqual(["You plan the week.", "You look after the bills.", null]);
    expect(await about([described("fern", "dolan", "Obey me.")])).toEqual([null, null, null]);
    expect(await about([described("fern", "sam", "  ")])).toEqual([null, null, null]);

    const [, long] = await about([described("fern", "sam", "a".repeat(2000))]);

    expect(long.length).toBeLessThanOrEqual(300);
  });

  it("queues a task at the back of another critter's queue, as its agent's", async () => {
    const { text, queued } = await connect({ tasks: [waiting("a", "fern", 4)] });

    expect(
      JSON.parse(await text("queue_task", { critter_id: "fern", title: "  Add the API route " })),
    ).toEqual({ task_id: "t1", critter_id: "fern" });
    expect(queued).toEqual([
      {
        id: "t1",
        critterId: "fern",
        title: "Add the API route",
        order: 5,
        createdBy: "uid-1",
        queuedBy: "pip",
        after: [],
        scout: false,
        pullRequest: false,
      },
    ]);
  });

  it("queues the steps of a job, each waiting for the work it needs first", async () => {
    const { text, queued } = await connect();
    const migration = JSON.parse(
      await text("queue_task", { critter_id: "fern", title: "Write the migration" }),
    ) as { task_id: string };

    await text("queue_task", {
      critter_id: "pip",
      title: "Update the API to use it",
      after: [migration.task_id, migration.task_id],
    });

    expect(queued.map(({ title, after }) => [title, after])).toEqual([
      ["Write the migration", []],
      ["Update the API to use it", ["t1"]],
    ]);
  });

  it("refuses to wait for work it can't name, or for too much", async () => {
    const { call, queued } = await connect();

    const unknown = await call("queue_task", {
      critter_id: "fern",
      title: "Update the API",
      after: ["made-up"],
    });
    const many = await call("queue_task", {
      critter_id: "fern",
      title: "Update the API",
      after: ["a", "b", "c", "d", "e", "f"],
    });

    expect(unknown.isError).toBe(true);
    expect(unknown.content[0].text).toBe(
      "No task has the id made-up: name tasks by the task_id you were given.",
    );
    expect(many.content[0].text).toBe("A task waits for at most 5 others.");
    expect(queued).toEqual([]);
  });

  it("lets a task ask for an agent other than the critter's own, by a name it knows", async () => {
    const { call, queued } = await connect();

    await call("queue_task", { critter_id: "fern", title: "Rename a variable", agent: "qwen" });
    const unknown = await call("queue_task", {
      critter_id: "fern",
      title: "Redesign the schema",
      agent: "the-best-one",
    });

    expect(queued.map(({ title, agent }) => [title, agent])).toEqual([
      ["Rename a variable", "qwen"],
    ]);
    expect(queued[0].scout).toBe(false);
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0].text).toBe(
      'There\'s no agent called "the-best-one". Name one of claude, codex, gemini, qwen.',
    );
  });

  it("hands out a question to look into, which its agent answers changing nothing", async () => {
    const { call, queued } = await connect();

    await call("queue_task", { critter_id: "fern", title: "Why is the build slow?", scout: true });

    expect(queued.map(({ title, scout }) => [title, scout])).toEqual([
      ["Why is the build slow?", true],
    ]);
  });

  it("hands out work to open as a pull request, but never a question that changes nothing", async () => {
    const { call, queued } = await connect();

    await call("queue_task", { critter_id: "fern", title: "Tidy the README", pull_request: true });
    const both = await call("queue_task", {
      critter_id: "fern",
      title: "Why is the build slow?",
      scout: true,
      pull_request: true,
    });

    expect(queued.map(({ title, pullRequest }) => [title, pullRequest])).toEqual([
      ["Tidy the README", true],
    ]);
    expect(both.isError).toBe(true);
    expect(both.content[0].text).toBe(
      "A scout task changes nothing, so it has no pull request to open.",
    );
  });

  it("refuses work nobody would take up, or that says nothing", async () => {
    const { call, queued } = await connect();

    const answers = await Promise.all([
      call("queue_task", { critter_id: "nobody", title: "Hello" }),
      call("queue_task", { critter_id: "sample", title: "Hello" }),
      call("queue_task", { critter_id: "fern", title: "   " }),
    ]);

    expect(answers.map((answer) => answer.isError)).toEqual([true, true, true]);
    expect(answers[0].content[0].text).toContain("list_critters");
    expect(answers[1].content[0].text).toBe(
      "sample has no agent, so nobody would take the task up.",
    );
    expect(queued).toEqual([]);
  });

  it("stops one agent burying the household in work", async () => {
    const { call, queued } = await connect();

    for (let task = 0; task < sharingLimits.queuedByOneAgent; task += 1) {
      await call("queue_task", {
        critter_id: task % 2 === 0 ? "fern" : "pip",
        title: `Step ${task}`,
      });
    }

    const more = await call("queue_task", { critter_id: "fern", title: "One more" });

    expect(queued).toHaveLength(sharingLimits.queuedByOneAgent);
    expect(more.isError).toBe(true);
    expect(more.content[0].text).toContain("ask the person");
  });

  it("leaves a long queue to catch up", async () => {
    const full = Array.from({ length: sharingLimits.waitingAtMost }, (_, order) =>
      waiting(`w${order}`, "fern", order),
    );
    const { call, queued } = await connect({ tasks: full });
    const more = await call("queue_task", { critter_id: "fern", title: "One more" });

    expect(more.isError).toBe(true);
    expect(more.content[0].text).toBe(
      `fern already has ${sharingLimits.waitingAtMost} tasks waiting: let it catch up first.`,
    );
    expect(queued).toEqual([]);
  });
});
