// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import { cribWith, type GivenTask, startRunner, stopStarted } from "./taskRunner.test-utils";
import type { UndoWork } from "./undoing";

afterEach(stopStarted);

const asked = { by: "sam-uid", atMs: 5, said: null };

/** Finished work someone asked to take back. */
const finished: GivenTask = {
  id: "t1",
  title: "Fix the flaky test",
  state: "done",
  order: 0,
  report: "Gave the clock test a fixed clock.",
  undo: asked,
};

const waiting: GivenTask = { id: "t2", title: "Tidy the README", state: "queued", order: 1 };

describe("taking a critter's finished work back", () => {
  it("takes it back once, as asked, and says what came of it", async () => {
    const undo = vi.fn<UndoWork>(async () => "Put 1 file back as it was: clock.test.ts.");
    const { taskRunner, answerUndo, latest } = startRunner(
      undefined,
      undefined,
      undefined,
      undefined,
      undo,
    );

    taskRunner.look(cribWith([finished]));
    taskRunner.look(cribWith([finished]));
    await vi.waitFor(() => expect(answerUndo).toHaveBeenCalled());

    expect(undo).toHaveBeenCalledOnce();
    expect(undo).toHaveBeenCalledWith(expect.objectContaining({ id: "t1" }));
    expect(answerUndo).toHaveBeenCalledWith(
      "crib-1",
      "t1",
      "Put 1 file back as it was: clock.test.ts.",
    );
    expect(latest()?.activity.slice(-2)).toEqual([
      "Took back: Fix the flaky test",
      "Put 1 file back as it was: clock.test.ts.",
    ]);
  });

  it("holds new work back until it's done, and takes nothing back while work is in hand", async () => {
    const taking: { finish?: (said: string) => void } = {};
    const undo = vi.fn<UndoWork>(
      () =>
        new Promise((finish) => {
          taking.finish = finish;
        }),
    );
    const { taskRunner, runs } = startRunner(undefined, undefined, undefined, undefined, undo);

    taskRunner.look(cribWith([{ ...finished, undo: null }, waiting]));
    await vi.waitFor(() => expect(runs).toHaveLength(1));
    taskRunner.look(cribWith([finished, { ...waiting, state: "active" }]));

    expect(undo).not.toHaveBeenCalled();

    runs[0].finish({ ok: true, summary: "Tidied." });
    await vi.waitFor(() => expect(undo).toHaveBeenCalledOnce());
    taskRunner.look(cribWith([finished, { ...waiting, id: "t3", order: 2 }]));

    expect(runs).toHaveLength(1);

    taking.finish?.("Put it back.");
    await vi.waitFor(() => expect(runs).toHaveLength(2));
  });

  it("answers where it can't take work back, or taking it back went wrong", async () => {
    const cant = startRunner();
    const broken = startRunner(undefined, undefined, undefined, undefined, async () =>
      Promise.reject(new Error("The index is locked.")),
    );

    cant.taskRunner.look(cribWith([finished]));
    broken.taskRunner.look(cribWith([finished]));
    await vi.waitFor(() => expect(cant.answerUndo).toHaveBeenCalled());
    await vi.waitFor(() => expect(broken.answerUndo).toHaveBeenCalled());

    expect(cant.answerUndo).toHaveBeenCalledWith(
      "crib-1",
      "t1",
      "Only a terminal or the desktop app takes a task's changes back, on the computer that did the work.",
    );
    expect(broken.answerUndo).toHaveBeenCalledWith(
      "crib-1",
      "t1",
      "Its changes couldn't be taken back: The index is locked.",
    );
  });
});
