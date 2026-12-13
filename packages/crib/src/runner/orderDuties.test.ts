import { describe, expect, it } from "vitest";

import { mealMinutes } from "../food/meal";
import { critterNeedsAt } from "../needs/needsAt";
import { errandMinutes, type StoredOrder } from "../orders/order";
import type { RunningCrib, StoredCritter } from "../runningCrib";
import { sampleCrib, sampleRunner } from "../sampleCrib.test-utils";
import { runnerDuties } from "./runnerDuties";

const now = 10_000_000;
const me = sampleRunner({ id: "me", startedAtMs: now - 60_000, heartbeatAtMs: now });

/** Somewhere to send a critter: a television, and a fridge, with a mixer and stove to cook with. */
const furniture = [
  { id: "tv-1", kind: "tv" as const },
  { id: "fridge-1", kind: "fridge" as const },
  { id: "stove-1", kind: "stove" as const },
  { id: "mixer-1", kind: "mixer" as const },
];

const sent = (furnitureId: string, errand: StoredOrder["errand"]): StoredOrder => {
  return { furnitureId, errand, startedAt: null, minutes: null };
};

/** The sample crib at `now`, with Bramble, whose agent has finished, held by `me` and changed as `bramble` says. */
const crib = (
  bramble: Partial<StoredCritter>,
  overrides: Partial<RunningCrib> = {},
): RunningCrib => {
  const sample = sampleCrib();

  return {
    ...sample,
    clock: { ...sample.clock, setAtMs: now, keptAtMs: now },
    runners: [me],
    critters: sample.critters.map((critter) =>
      critter.id === "bramble"
        ? { ...critter, runner: "me", needs: { ...critter.needs, tending: null }, ...bramble }
        : critter,
    ),
    furniture,
    larder: { eggs: 2, cheese: 1 },
    ...overrides,
  };
};

const minute = sampleCrib().clock.minute;

/** What `me` should do for Bramble in `running`. */
const forBramble = (running: RunningCrib) => {
  return runnerDuties(running, "me", now).filter(
    (duty) => "critterId" in duty && duty.critterId === "bramble",
  );
};

describe("what a runner does about what someone sent a critter to do", () => {
  it("sets a critter sent to watch the television off for long enough to fill its fun", () => {
    const running = crib({ order: sent("tv-1", "fun") });
    const needs = critterNeedsAt(running.critters[2], minute);

    expect(forBramble(running)).toEqual([
      {
        type: "setOff",
        critterId: "bramble",
        order: {
          ...sent("tv-1", "fun"),
          startedAt: minute,
          minutes: errandMinutes("fun", needs.levels.fun),
        },
        needs: { ...needs, minute },
      },
    ]);
  });

  it("sets one sent to the fridge on a meal, as long as the meal takes", () => {
    const [duty] = forBramble(crib({ order: sent("fridge-1", "meal") }));

    expect(duty).toMatchObject({
      type: "cook",
      critterId: "bramble",
      meal: { dish: "omelette", startedAt: minute },
      order: { furnitureId: "fridge-1", startedAt: minute, minutes: mealMinutes("omelette") },
    });
  });

  it("lets an order go, for no time at all, when the piece has gone or there's nothing to cook", () => {
    const dropped = (order: StoredOrder) => ({
      type: "dropOrder",
      critterId: "bramble",
      order: { ...order, startedAt: minute, minutes: 0 },
    });

    expect(forBramble(crib({ order: sent("bed-1", "energy") }))).toEqual([
      dropped(sent("bed-1", "energy")),
    ]);
    expect(forBramble(crib({ order: sent("fridge-1", "meal") }, { larder: {} }))).toEqual([
      dropped(sent("fridge-1", "meal")),
    ]);
  });

  it("holds an order while the critter's agent is in the middle of a task, or it's eating", () => {
    const working = { home: "checkout", status: "working" as const, order: sent("tv-1", "fun") };
    const terminal = sampleRunner({ id: "me", home: "checkout", heartbeatAtMs: now });
    const eating = {
      order: sent("tv-1", "fun"),
      meal: { dish: "omelette" as const, with: ["eggs" as const], startedAt: minute - 3 },
    };

    expect(forBramble(crib(working, { runners: [terminal] }))).toEqual([]);
    expect(forBramble(crib(eating))).toEqual([]);
  });

  it("has nothing more to do once a critter has set off", () => {
    const order = { ...sent("tv-1", "fun"), startedAt: minute - 5, minutes: 30 };

    expect(forBramble(crib({ order }))).toEqual([]);
  });
});
