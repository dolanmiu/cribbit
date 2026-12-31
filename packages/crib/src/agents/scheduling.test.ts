// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { runnerSettings, scheduleSettings } from "@punktown/models";

import { db, firestore, resetFirestore } from "../firestore/fakeFirestore.test-utils";
import { createScheduleStore } from "../firestore/scheduleStore";
import type { RunningCrib } from "../runningCrib";
import { sampleCrib, sampleRunner } from "../sampleCrib.test-utils";
import type { AgentOutcome, AgentTask } from "./agentTask";
import { startScheduling } from "./scheduling";

vi.mock(
  "firebase/firestore",
  async () => (await import("../firestore/fakeFirestore.test-utils")).firestore.module,
);

const path = "cribs/crib-1/schedules/bramble";
/** A Wednesday morning, before work. */
const morning = Date.parse("2026-12-23T07:00:00Z");
const hour = 60 * 60_000;

/** The sample crib, with this terminal (`runner-1`) holding Bramble unless told otherwise. */
const cribWith = (runner = "runner-1"): RunningCrib => {
  const crib = sampleCrib();

  return {
    ...crib,
    runners: [sampleRunner({ id: "runner-1", kind: "cli", home: "bramble-home" })],
    critters: crib.critters.map((critter) =>
      critter.id === "bramble" ? { ...critter, home: "bramble-home", runner } : critter,
    ),
  };
};

const daily = {
  days: ["mon", "tue", "wed", "thu", "fri", "sat", "sun"],
  times: [8 * 60],
  task: "Say what's on today",
  startedAtMs: morning - 23 * hour,
};

const stored = (more: Record<string, unknown> = {}) => ({
  shifts: { daily },
  ask: null,
  timeZone: "UTC",
  writtenBy: "uid-1",
  ...more,
});

const asking = (text = "Every day at 8, say what's on today") =>
  stored({ shifts: {}, ask: { id: "ask-1", text, problem: null } });

const schedule = () => firestore.docs.get(path) as ReturnType<typeof stored> | undefined;

/** The titles of the tasks queued so far. */
const queued = (): unknown[] =>
  [...firestore.docs]
    .filter(([key]) => key.startsWith("cribs/crib-1/tasks/"))
    .map(([, task]) => task.title);

const running: ReturnType<typeof startScheduling>[] = [];

/** Bramble keeping its schedule, whose agent says `says`, or thinks until it's stopped. */
const start = ({
  says = "" as string | null,
  launch = ["claude-agent-acp"] as readonly string[] | null,
  crib = cribWith(),
  thinksForMs = 0,
} = {}) => {
  const tasks: AgentTask[] = [];
  const notes: string[] = [];
  const scheduling = startScheduling({
    cribId: "crib-1",
    critterId: "bramble",
    uid: "uid-1",
    runnerId: "runner-1",
    launch,
    runAgent: async (_launch, task): Promise<AgentOutcome> => {
      tasks.push(task);

      if (says === null) {
        await new Promise((resolve) => task.signal.addEventListener("abort", resolve));
        return { ok: false, summary: "Stopped before it finished." };
      }

      await new Promise((resolve) => setTimeout(resolve, thinksForMs));

      return { ok: true, summary: says, said: says };
    },
    emptyFolder: async () => "/tmp/empty",
    schedules: createScheduleStore(db),
    onNote: (line) => notes.push(line),
  });

  running.push(scheduling);
  scheduling.look(crib);

  return { scheduling, tasks, notes };
};

const settle = () => vi.advanceTimersByTimeAsync(0);
const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(morning);
});

afterEach(async () => {
  await Promise.all(running.splice(0).map((each) => each.stop()));
  resetFirestore();
  vi.useRealTimers();
});

describe("keeping a critter to its schedule", () => {
  it("queues a shift's task as its time comes, with nothing else happening in the town", async () => {
    firestore.docs.set(path, stored());
    const { notes } = start();

    await pass(hour - 1);
    expect(queued()).toEqual([]);

    await pass(runnerSettings.dutyTickSeconds * 1000);
    expect(queued()).toEqual(["Say what's on today"]);
    expect(schedule()?.shifts.daily.startedAtMs).toBe(morning + hour);
    expect(notes).toEqual(["Time for its shift: Say what's on today"]);

    await pass(hour);
    expect(queued()).toHaveLength(1);
  });

  it("starts what was missed while it was off, once, whichever terminal opens next", async () => {
    firestore.docs.set(
      path,
      stored({ shifts: { daily: { ...daily, startedAtMs: morning - 100 * hour } } }),
    );
    start();
    await pass(60_000);
    start();
    await pass(60_000);
    expect(queued()).toEqual(["Say what's on today"]);
  });

  it("leaves it to the runner holding the critter, and to its own person's word", async () => {
    const missed = { shifts: { daily: { ...daily, startedAtMs: 0 } } };

    firestore.docs.set(path, stored(missed));
    start({ crib: cribWith("runner-2") });
    start({ launch: null });
    await pass(60_000);
    expect(queued()).toEqual([]);

    firestore.docs.set(path, stored({ ...missed, writtenBy: "someone-else" }));
    start();
    await pass(60_000);
    expect(queued()).toEqual([]);
  });

  it("tries a start again when the town turned it down, saying so once", async () => {
    firestore.docs.set(
      path,
      stored({ shifts: { daily: { ...daily, startedAtMs: morning - 48 * hour } } }),
    );
    firestore.commits.before = () => {
      throw new Error("offline");
    };
    const { notes } = start();

    await pass(30_000);
    expect(queued()).toEqual([]);
    expect(notes).toEqual(["Couldn't start its shift: offline"]);

    firestore.commits.before = () => {};
    await pass(runnerSettings.dutyTickSeconds * 1000);
    expect(queued()).toEqual(["Say what's on today"]);
  });
});

describe("working out a schedule", () => {
  const reply = JSON.stringify({
    shifts: [{ days: ["wed"], times: ["08:00"], task: "Say what's on today" }],
  });

  it("has the critter's agent turn what was said into shifts, with nothing in reach", async () => {
    firestore.docs.set(path, asking());
    const { tasks } = start({ says: reply });

    await settle();
    expect(tasks).toHaveLength(1);
    expect(tasks[0]).toMatchObject({ cwd: "/tmp/empty", mcpServers: [], villageToolsOnly: true });
    expect(tasks[0].prompt).toContain("Every day at 8, say what's on today");
    expect(
      await tasks[0].ask({ action: "Read a file", detail: null, canOnce: true, canAlways: true }),
    ).toBe("no");
    expect(schedule()?.ask).toBeNull();
    expect(Object.values(schedule()?.shifts ?? {})).toEqual([
      { days: ["wed"], times: [480], task: "Say what's on today", startedAtMs: morning },
    ]);

    // Its first start is the next one to come.
    await pass(hour + runnerSettings.dutyTickSeconds * 1000);
    expect(queued()).toEqual(["Say what's on today"]);
  });

  it("doesn't miss a time that came while its agent was thinking", async () => {
    vi.setSystemTime(morning + hour - 2_000);
    firestore.docs.set(path, asking());
    start({ says: reply, thinksForMs: 5_000 });

    await pass(5_000 + runnerSettings.dutyTickSeconds * 1000);
    expect(queued()).toEqual(["Say what's on today"]);
  });

  it("says why it couldn't, and asks its agent only once", async () => {
    firestore.docs.set(path, asking("Do it soon"));
    const { tasks } = start({ says: '{"problem": "When should I do it?"}' });

    await pass(60_000);
    expect(tasks).toHaveLength(1);
    expect(schedule()?.ask).toMatchObject({
      text: "Do it soon",
      problem: "When should I do it?",
    });
  });

  it("says so when there's no agent to ask, or it takes too long", async () => {
    firestore.docs.set(path, asking());
    start({ launch: null });
    await settle();
    expect(schedule()?.ask).toMatchObject({
      problem: expect.stringContaining("no agent on its computer"),
    });

    firestore.docs.set(path, asking());
    start({ says: null });
    await pass(scheduleSettings.workOutWithinSeconds * 1000);
    await settle();
    expect(schedule()?.ask).toMatchObject({ problem: "Its agent took too long over it." });
  });

  it("stops thinking once what was asked is taken back, and minds the next thing asked", async () => {
    firestore.docs.set(path, asking());
    const { tasks } = start({ says: null });

    await settle();
    await createScheduleStore(db).change("crib-1", "uid-1", "bramble", {
      kind: "ask",
      id: "ask-2",
      text: "Fridays at 5, tidy up",
      timeZone: "UTC",
    });
    await settle();

    expect(tasks[0].signal.aborted).toBe(true);
    expect(tasks[1].prompt).toContain("Fridays at 5, tidy up");
    expect(schedule()?.ask).toMatchObject({ id: "ask-2", problem: null });
  });

  it("leaves what it was working out for next time as its terminal closes", async () => {
    firestore.docs.set(path, asking());
    const { scheduling, tasks } = start({ says: null });

    await settle();
    await scheduling.stop();
    expect(tasks[0].signal.aborted).toBe(true);
    expect(schedule()?.ask).toMatchObject({ id: "ask-1", problem: null });

    start({ says: reply });
    await settle();
    expect(schedule()?.ask).toBeNull();
  });
});
