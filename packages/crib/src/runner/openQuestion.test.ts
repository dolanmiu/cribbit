import { describe, expect, it } from "vitest";

import { runnerSettings } from "@cribbit/models";

import type { QueuedTask, StoredCritter } from "../runningCrib";
import { sampleCrib, sampleRunner } from "../sampleCrib.test-utils";
import { type AskingCrib, openQuestion, waitingCount } from "./openQuestion";

const nowMs = 1_000_000_000;
const asked = {
  id: "q1",
  action: "Run npm test",
  detail: null,
  canOnce: true,
  canAlways: true,
  answer: null,
};

/** The sample crib with Clover asking `question`, run by a runner last beating at `beatAtMs`. */
const cloverAsks = (
  question: StoredCritter["question"] = asked,
  beatAtMs = nowMs,
  status: StoredCritter["status"] = "blocked",
): AskingCrib => {
  const crib = sampleCrib();

  return {
    runners: [sampleRunner({ id: "terminal", heartbeatAtMs: beatAtMs })],
    critters: crib.critters.map((critter) =>
      critter.id === "clover" ? { ...critter, status, question, runner: "terminal" } : critter,
    ),
    tasks: [],
  };
};

describe("openQuestion", () => {
  it("offers a question nobody has answered while its runner is still running", () => {
    expect(openQuestion(cloverAsks(), "clover", nowMs)).toEqual(asked);
  });

  it("offers nothing once someone has answered, or the critter has moved on", () => {
    expect(openQuestion(cloverAsks({ ...asked, answer: "once" }), "clover", nowMs)).toBeNull();
    expect(openQuestion(cloverAsks(asked, nowMs, "working"), "clover", nowMs)).toBeNull();
    expect(openQuestion(cloverAsks(), "pip", nowMs)).toBeNull();
  });

  it("offers nothing left behind by a runner that has gone quiet", () => {
    const quietSince = nowMs - runnerSettings.staleAfterSeconds * 1000;

    expect(openQuestion(cloverAsks(asked, quietSince), "clover", nowMs)).toBeNull();
  });
});

describe("waitingCount", () => {
  it("counts only the critters an answer would still reach", () => {
    const quietSince = nowMs - runnerSettings.staleAfterSeconds * 1000;

    expect(waitingCount(cloverAsks(), nowMs)).toBe(1);
    expect(waitingCount(cloverAsks(asked, quietSince), nowMs)).toBe(0);
    expect(waitingCount(cloverAsks(null), nowMs)).toBe(0);
  });

  it("counts a critter with finished work nobody has looked over, once however much there is", () => {
    const finished = (id: string, review: QueuedTask["review"] = null): QueuedTask => ({
      id,
      critterId: "pip",
      title: `Task ${id}`,
      state: "done",
      order: 0,
      updatedAtMs: nowMs,
      report: "Done it.",
      review,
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
      session: null,
    });
    const crib = cloverAsks(null);

    expect(waitingCount({ ...crib, tasks: [finished("a"), finished("b")] }, nowMs)).toBe(1);
    expect(
      waitingCount(
        { ...crib, tasks: [finished("a", { verdict: "accepted", by: "sam", atMs: nowMs })] },
        nowMs,
      ),
    ).toBe(0);
  });
});
