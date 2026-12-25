// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import { sampleHire } from "../hires/hires.test-utils";
import { task } from "../runner/tasks.test-utils";
import type { QueuedTask, RunningCrib } from "../runningCrib";
import { cribWith, runner, startRunner, stopStarted } from "./taskRunner.test-utils";

afterEach(stopStarted);

const session = { id: "session-1", agent: "claude-acp" };
const said = (words: string, cost?: number) => ({
  ok: true,
  summary: words,
  said: words,
  spent: { tokens: null, cost: cost === undefined ? null : { amount: cost, currency: "USD" } },
});

/** Burrow's job, which it manages Clover through, as the crib shows it at `updatedAtMs`. */
const job = (updatedAtMs: number, more: Partial<QueuedTask> = {}): QueuedTask =>
  task("job", { critterId: "burrow", title: "Sort the bills out", updatedAtMs, ...more });

const gas = (more: Partial<QueuedTask> = {}): QueuedTask =>
  task("gas", {
    critterId: "clover",
    title: "Read the gas meter",
    queuedBy: "burrow",
    partOf: "job",
    ...more,
  });

const showing = (...tasks: QueuedTask[]): RunningCrib => ({
  ...cribWith([]),
  tasks,
  hires: [sampleHire("burrow", "clover")],
});

/** Lets the runner's own promises, and the writes it queued, go through. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

/** A runner whose agent has taken the job up and shared a part of it out. */
const sharedOut = async (...given: Parameters<typeof startRunner>) => {
  const started = startRunner(...given);

  started.taskRunner.look(showing(job(1)));
  started.taskRunner.look(showing(job(2, { state: "active" }), gas()));
  started.runs[0].finish(said("Waiting for the meter.", 1));
  await settle();

  return started;
};

describe("a job whose agent shares parts of it out", () => {
  it("goes back in the queue as its turn ends, and frees its critter", async () => {
    const { runs, states, statuses, end, latest } = await sharedOut();

    expect(runs[0].task.prompt).toContain("(critter_id clover): Help burrow.");
    expect(states()).toEqual(["job:active", "job:queued"]);
    expect(statuses()).toEqual(["working", "complete"]);
    expect(end).not.toHaveBeenCalled();
    expect(latest()?.task).toBeNull();
    expect(latest()?.activity).toContain("Waiting for Clover: Sort the bills out");
  });

  it("is taken up again in its conversation once its parts are in, and ends with its whole cost", async () => {
    const { taskRunner, runs, states, end, latest } = await sharedOut();

    // The crib still shows the job as it was before it was put back.
    taskRunner.look(showing(job(2, { state: "active", session }), gas({ state: "done" })));
    expect(states()).toEqual(["job:active", "job:queued"]);
    taskRunner.look(showing(job(3, { session }), gas({ state: "active" })));
    expect(runs).toHaveLength(1);

    taskRunner.look(
      showing(job(3, { session }), gas({ state: "done", report: "It says 4,182.", order: 4 })),
    );
    expect(runs).toHaveLength(2);
    expect(runs[1].task.resume).toMatchObject({
      sessionId: "session-1",
      spentBefore: { amount: 1, currency: "USD" },
    });
    expect(runs[1].task.resume?.prompt).toContain("It says 4,182.");
    expect(latest()?.activity).toContain("Took up again: Sort the bills out");

    runs[1].finish(said("The gas is £84 this month.", 0.5));
    await vi.waitFor(() =>
      expect(end).toHaveBeenCalledWith("crib-1", "job", {
        state: "done",
        report: "The gas is £84 this month.",
        spent: { seconds: 0, tokens: null, cost: { amount: 1.5, currency: "USD" } },
        uid: runner.uid,
      }),
    );
  });

  it("waits again for a part its agent sent back", async () => {
    const { taskRunner, runs, states, end } = await sharedOut();
    const done = gas({ state: "done", report: "It says 4." });

    taskRunner.look(showing(job(3, { session }), done));
    taskRunner.look(
      showing(job(4, { state: "active", session }), done, {
        ...gas(),
        id: "gas-again",
        followUpOf: "gas",
      }),
    );
    runs[1].finish(said("Asked for the whole number."));
    await settle();

    expect(states()).toEqual(["job:active", "job:queued", "job:active", "job:queued"]);
    expect(end).not.toHaveBeenCalled();
  });

  it("isn't over until its agent has heard of a part that came in as it worked", async () => {
    const { taskRunner, runs, states } = startRunner();

    taskRunner.look(showing(job(1)));
    taskRunner.look(showing(job(2, { state: "active" }), gas({ state: "done", report: "4,182" })));
    runs[0].finish(said("Shared the meter out."));
    await settle();
    expect(states()).toEqual(["job:active", "job:queued"]);

    taskRunner.look(showing(job(3, { session }), gas({ state: "done", report: "4,182" })));
    expect(runs[1].task.resume?.prompt).toContain("4,182");
  });

  it("gets on with its critter's other work meanwhile", async () => {
    const { taskRunner, runs } = await sharedOut();
    const other = task("other", { critterId: "burrow", title: "Water the plants", order: 1 });

    taskRunner.look(showing(job(3, { session }), gas({ state: "active" }), other));

    expect(runs[1].task.prompt).toMatch(/^Water the plants/);
  });

  it("is woken with what someone tells it as it waits, told once", async () => {
    const { taskRunner, runs, heard } = await sharedOut();
    const message = { id: "m1", text: "Leave the gas, it's paid", by: "sam", atMs: 5 };
    const listened = vi.fn();

    taskRunner.look(showing(job(3, { session, message }), gas({ state: "active" })));
    runs[1].task.messages?.listen(listened);
    taskRunner.look(
      showing(job(4, { state: "active", session, message }), gas({ state: "active" })),
    );
    await settle();

    expect(runs[1].task.resume?.prompt).toContain("Leave the gas, it's paid");
    expect(heard).toHaveBeenCalledExactlyOnceWith("crib-1", "job", "m1");
    expect(listened).not.toHaveBeenCalled();
  });
});

describe("a shared job that ends early", () => {
  const stop = { by: "sam", atMs: 9 };

  it("stops with its parts, when someone stops it as it waits", async () => {
    const { taskRunner, runs, end, withdraw, askToStop } = await sharedOut();
    const crib = showing(
      job(3, { session, stop }),
      gas({ state: "active" }),
      { ...gas(), id: "water" },
      { ...gas({ state: "done" }), id: "power" },
    );

    taskRunner.look(crib);
    taskRunner.look(crib);
    await settle();

    expect(runs).toHaveLength(1);
    expect(end).toHaveBeenCalledExactlyOnceWith(
      "crib-1",
      "job",
      expect.objectContaining({ state: "failed", report: expect.stringMatching(/^Stopped/) }),
    );
    expect(askToStop).toHaveBeenCalledExactlyOnceWith("crib-1", "gas", runner.uid);
    expect(withdraw).toHaveBeenCalledExactlyOnceWith("crib-1", "water");
  });

  it("stops with its parts, when someone stops it as its agent works", async () => {
    const { taskRunner, end, askToStop } = startRunner();

    taskRunner.look(showing(job(1)));
    taskRunner.look(showing(job(2, { state: "active", stop }), gas({ state: "active" })));
    await settle();

    expect(end).toHaveBeenCalledWith("crib-1", "job", expect.objectContaining({ state: "failed" }));
    expect(askToStop).toHaveBeenCalledExactlyOnceWith("crib-1", "gas", runner.uid);
  });

  it("carries on after the terminal running it stops, since the crib has all of it", async () => {
    const { taskRunner, runs, states, end } = startRunner();

    taskRunner.look(showing(job(2, { state: "active", session }), gas({ state: "active" })));
    await settle();
    expect(states()).toEqual(["job:queued"]);
    expect(runs).toHaveLength(0);

    taskRunner.look(showing(job(3, { session }), gas({ state: "done", report: "4,182" })));
    expect(runs[0].task.resume?.prompt).toContain("4,182");
    expect(runs[0].task.prompt).toContain("An agent before you started on this");
    expect(end).not.toHaveBeenCalled();
  });

  it("goes back to wait when its own terminal stops with parts still out", async () => {
    const { taskRunner, states } = startRunner();

    taskRunner.look(showing(job(1)));
    taskRunner.look(showing(job(2, { state: "active", session }), gas({ state: "active" })));
    await taskRunner.stop();

    expect(states()).toEqual(["job:active", "job:queued"]);
  });
});

describe("a task that waits for another of its own critter's", () => {
  it("starts once that's done, in the same terminal", async () => {
    const { taskRunner, runs } = startRunner();
    const first = task("first", { critterId: "burrow", title: "Measure up" });
    const second = task("second", {
      critterId: "burrow",
      title: "Order the shelves",
      order: 1,
      after: ["first"],
    });

    taskRunner.look(showing(first, second));
    runs[0].finish(said("90 cm."));
    await settle();
    taskRunner.look(showing({ ...first, state: "done", updatedAtMs: 3 }, second));

    expect(runs[1]?.task.prompt).toMatch(/^Order the shelves/);
  });
});
