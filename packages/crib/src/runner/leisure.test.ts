import { describe, expect, it } from "vitest";

import { olderTaskDefaults, type TaskState } from "@punktown/models";

import type { QueuedTask, RunningCrib, StoredCritter } from "../runningCrib";
import { sampleCrib, sampleMinute } from "../sampleCrib.test-utils";
import { isAtLeisure } from "./leisure";

const content = { hunger: 90, energy: 90, fun: 90, social: 90, hygiene: 90, comfort: 90 };

/** The sample crib with Pip living in a checkout, its work done and its needs seen to. */
const cribWith = (
  pip: Partial<StoredCritter> = {},
  more: Partial<RunningCrib> = {},
): RunningCrib => {
  const crib = sampleCrib();

  return {
    ...crib,
    critters: crib.critters.map((critter) =>
      critter.id === "pip"
        ? {
            ...critter,
            home: "burrow",
            status: "complete",
            needs: { tending: null, minute: sampleMinute, levels: content },
            ...pip,
          }
        : critter,
    ),
    ...more,
  };
};

const task = (state: TaskState, more: Partial<QueuedTask> = {}): QueuedTask => ({
  ...olderTaskDefaults,
  id: "t1",
  critterId: "pip",
  title: "Tidy up",
  state,
  order: 0,
  updatedAtMs: 0,
  ...more,
});

const isFree = (crib: RunningCrib): boolean => isAtLeisure(crib, "pip", Date.now());

describe("isAtLeisure", () => {
  it("is with its work done and nowhere to be", () => {
    expect(isFree(cribWith())).toBe(true);
    expect(isFree(cribWith({}, { tasks: [task("done"), task("failed")] }))).toBe(true);
    // Work held up by somebody else's isn't its to take up yet.
    expect(
      isFree(
        cribWith(
          {},
          {
            tasks: [
              task("queued", { after: ["t2"] }),
              task("active", { id: "t2", critterId: "x" }),
            ],
          },
        ),
      ),
    ).toBe(true);
  });

  it("isn't at work, or with some to take up", () => {
    expect(isFree(cribWith({ status: "working" }))).toBe(false);
    expect(isFree(cribWith({}, { tasks: [task("queued")] }))).toBe(false);
    expect(isFree(cribWith({}, { tasks: [task("active")] }))).toBe(false);
  });

  it("isn't while it sees to a need, or has been sent somewhere", () => {
    const order = { furnitureId: "tv-1", errand: "fun", startedAt: null, minutes: null } as const;

    expect(
      isFree(
        cribWith({
          needs: { tending: "energy", minute: sampleMinute, levels: { ...content, energy: 30 } },
        }),
      ),
    ).toBe(false);
    expect(isFree(cribWith({ order }))).toBe(false);
    expect(
      isFree(
        cribWith({
          order: { ...order, startedAt: sampleMinute - 2, minutes: 30 },
          needs: { tending: null, minute: sampleMinute - 2, levels: content },
        }),
      ),
    ).toBe(false);
  });

  it("isn't for a sample critter, or with the clock paused", () => {
    const { clock } = sampleCrib();

    expect(isFree(cribWith({ home: null }))).toBe(false);
    expect(isFree(cribWith({}, { clock: { ...clock, speed: "pause" } }))).toBe(false);
  });
});
