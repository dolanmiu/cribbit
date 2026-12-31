import { describe, expect, it } from "vitest";

import type { PermissionAnswer } from "@punktown/models";

import type { RunningCrib, StoredCritter } from "../runningCrib";
import { sampleCrib, sampleRunner } from "../sampleCrib.test-utils";
import { dutyKey, runnerDuties } from "./runnerDuties";
import { sampleAction } from "./sampleAgent";

const now = 10_000_000;
const me = sampleRunner({ id: "me", startedAtMs: now - 60_000, heartbeatAtMs: now });
const question = {
  id: "sample-clover",
  action: sampleAction,
  detail: null,
  canOnce: true,
  canAlways: false,
  answer: null,
};

/** The sample crib at `now`, every critter held by `me`, with Clover changed as `clover` says. */
const crib = (clover: Partial<StoredCritter> = {}): RunningCrib => {
  const sample = sampleCrib();

  return {
    ...sample,
    clock: { ...sample.clock, setAtMs: now, keptAtMs: now },
    runners: [me],
    critters: sample.critters.map((critter) => ({
      ...critter,
      runner: "me",
      ...(critter.id === "clover" ? clover : {}),
    })),
  };
};

const answered = (answer: PermissionAnswer) => crib({ question: { ...question, answer } });

describe("a sample critter waiting on you", () => {
  it("asks something to answer, since it has no agent to ask for it", () => {
    expect(runnerDuties(crib(), "me", now)).toEqual([
      { type: "ask", critterId: "clover", question },
    ]);
  });

  it("waits while its question is open", () => {
    expect(runnerDuties(crib({ question }), "me", now)).toEqual([]);
  });

  it.each<PermissionAnswer>(["once", "no"])("stops waiting once someone answers %s", (answer) => {
    const [duty] = runnerDuties(answered(answer), "me", now);

    expect(duty).toMatchObject({
      type: "settle",
      change: { critterId: "clover", status: "complete", needs: { minute: expect.any(Number) } },
    });
    expect(dutyKey(duty)).toBe("settle:clover");
  });

  it("is only asked for by the runner holding it", () => {
    const other = sampleRunner({ id: "other", startedAtMs: now - 30_000, heartbeatAtMs: now });
    const held = crib();
    const shared = { ...held, runners: [me, other] };

    expect(runnerDuties(shared, "other", now)).not.toContainEqual(
      expect.objectContaining({ type: "ask" }),
    );
  });

  it("leaves a critter with a home to its own agent", () => {
    const terminal = sampleRunner({ id: "terminal", home: "checkout", heartbeatAtMs: now });
    const inCheckout = (clover: Partial<StoredCritter>): RunningCrib => {
      const held = crib({ home: "checkout", runner: "terminal", ...clover });

      return { ...held, runners: [terminal] };
    };

    expect(runnerDuties(inCheckout({}), "terminal", now)).toEqual([]);
    expect(
      runnerDuties(inCheckout({ question: { ...question, answer: "once" } }), "terminal", now),
    ).toEqual([]);
  });
});
