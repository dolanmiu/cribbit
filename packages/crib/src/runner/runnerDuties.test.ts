import { describe, expect, it } from "vitest";

import { olderTaskDefaults, runnerSettings } from "@punktown/models";

import { needsAt } from "../needs/needsAt";
import type { RunningCrib, StoredRunner } from "../runningCrib";
import { sampleCrib, sampleRunner } from "../sampleCrib.test-utils";
import { dutyKey, isLive, runnerDuties } from "./runnerDuties";
import { sampleAction } from "./sampleAgent";

const { checkpointEveryMinutes } = runnerSettings;

const now = 10_000_000;
const second = 1000;
const me = sampleRunner({ id: "me", startedAtMs: now - 60 * second, heartbeatAtMs: now });

/** What Clover, the sample critter waiting on you, has asked, so only the duties under test come up. */
const asked = {
  id: "sample-clover",
  action: sampleAction,
  detail: null,
  canOnce: true,
  canAlways: false,
  answer: null,
};

/**
 * The sample crib at `now`, its clock just kept, run by `runners`, its
 * critters held as `held` says, and Clover's question already asked.
 */
const crib = (
  runners: readonly StoredRunner[],
  held: Readonly<Record<string, string>> = {},
  overrides: Partial<RunningCrib> = {},
): RunningCrib => {
  const sample = sampleCrib();

  return {
    ...sample,
    clock: { ...sample.clock, setAtMs: now, keptAtMs: now },
    runners,
    critters: sample.critters.map((critter) => ({
      ...critter,
      runner: held[critter.id] ?? null,
      question: critter.id === "clover" ? asked : critter.question,
    })),
    ...overrides,
  };
};

const all = { bramble: "me", clover: "me", pip: "me" };

describe("runnerDuties", () => {
  it("joins a crib it is not yet running", () => {
    expect(runnerDuties(crib([]), "me", now)).toEqual([{ type: "join" }]);
  });

  it("claims every free critter when it runs the crib alone, then has nothing to do", () => {
    expect(runnerDuties(crib([me]), "me", now)).toEqual([
      { type: "claim", critterId: "pip" },
      { type: "claim", critterId: "clover" },
      { type: "claim", critterId: "bramble" },
    ]);
    expect(runnerDuties(crib([me], all), "me", now)).toEqual([]);
  });

  it("takes on only the critters of its own home", () => {
    const terminal = sampleRunner({ id: "terminal", home: "checkout", heartbeatAtMs: now });
    const fern = { ...sampleCrib().critters[0], id: "fern", home: "checkout" };
    const withFern = crib([me, terminal], all);
    const both = { ...withFern, critters: [...withFern.critters, fern] };

    expect(runnerDuties(both, "terminal", now)).toEqual([{ type: "claim", critterId: "fern" }]);
    expect(runnerDuties(both, "me", now)).toEqual([]);
  });

  it("beats once its last heartbeat is due", () => {
    const later = now + runnerSettings.heartbeatSeconds * second;

    expect(runnerDuties(crib([me], all), "me", later)).toContainEqual({ type: "heartbeat" });
  });

  it("only beats while it may already count as gone, and takes nothing on", () => {
    const quiet = { ...me, heartbeatAtMs: now - runnerSettings.staleAfterSeconds * second };

    expect(isLive(quiet, now)).toBe(false);
    expect(runnerDuties(crib([quiet]), "me", now)).toEqual([{ type: "heartbeat" }]);
  });

  it("hands a critter to a newcomer, who waits for it rather than taking it", () => {
    const newcomer = sampleRunner({ id: "newcomer", startedAtMs: now, heartbeatAtMs: now });
    const shared = crib([me, newcomer], all);

    expect(runnerDuties(shared, "me", now)).toEqual([{ type: "release", critterId: "pip" }]);
    expect(runnerDuties(shared, "newcomer", now)).toEqual([]);
    expect(
      runnerDuties(crib([me, newcomer], { bramble: "me", clover: "me" }), "newcomer", now),
    ).toEqual([{ type: "claim", critterId: "pip" }]);
  });

  it("keeps a checkout critter whose agent is mid-task, handing it on once the task ends", () => {
    const newcomer = sampleRunner({ id: "newcomer", startedAtMs: now, heartbeatAtMs: now });
    const pip = (status: "working" | "complete", state: "active" | "done") =>
      crib([me, newcomer], all, {
        critters: crib([], all).critters.map((critter) =>
          critter.id === "pip" ? { ...critter, status } : critter,
        ),
        tasks: [
          {
            id: "t",
            critterId: "pip",
            title: "Fix it",
            state,
            order: 0,
            updatedAtMs: now,
            ...olderTaskDefaults,
          },
        ],
      });
    const withHome = (shared: RunningCrib): RunningCrib => ({
      ...shared,
      runners: shared.runners.map((runner) => ({ ...runner, home: "checkout" })),
      critters: shared.critters.map((critter) => ({ ...critter, home: "checkout" })),
    });

    expect(runnerDuties(withHome(pip("working", "active")), "me", now)).not.toContainEqual({
      type: "release",
      critterId: "pip",
    });
    expect(runnerDuties(withHome({ ...pip("complete", "active") }), "me", now)).not.toContainEqual({
      type: "release",
      critterId: "pip",
    });
    expect(runnerDuties(withHome(pip("complete", "done")), "me", now)).toContainEqual({
      type: "release",
      critterId: "pip",
    });
  });

  it("takes over the critters of a runner that stopped beating", () => {
    const gone = sampleRunner({ id: "gone", startedAtMs: 0, heartbeatAtMs: 0 });

    expect(runnerDuties(crib([gone, me], { pip: "gone" }), "me", now)).toContainEqual({
      type: "claim",
      critterId: "pip",
    });
  });

  it("records a held critter's needs once they fall far enough behind the clock", () => {
    const later = now + checkpointEveryMinutes * second;
    const awake = { ...me, heartbeatAtMs: later };
    const kept = { ...crib([]).clock, keptAtMs: later };
    const [pip] = sampleCrib().critters;
    const minute = pip.needs.minute + checkpointEveryMinutes;

    expect(runnerDuties(crib([awake], all, { clock: kept }), "me", later)).toContainEqual({
      type: "checkpoint",
      critterId: pip.id,
      needs: { ...needsAt(pip.needs, pip.status, minute, "anytime"), minute },
    });
  });

  it("starts a critter seeing to its hunger on a meal, when the kitchen has what it needs", () => {
    const minute = crib([me]).clock.minute;
    const kitchen = {
      furniture: [
        { id: "stove-1", kind: "stove" as const, at: { x: 0, z: 5 }, rotation: 0 },
        { id: "mixer-1", kind: "mixer" as const, at: { x: 2, z: 5 }, rotation: 0 },
      ],
      larder: { eggs: 2, cheese: 1 },
    };

    // Bramble has gone off to see to its hunger, but with nothing to cook, it snacks.
    expect(runnerDuties(crib([me], all), "me", now)).toEqual([]);
    expect(runnerDuties(crib([me], all, kitchen), "me", now)).toEqual([
      {
        type: "cook",
        critterId: "bramble",
        meal: { dish: "omelette", with: ["eggs", "cheese"], startedAt: minute },
        needs: expect.objectContaining({ tending: "hunger", minute }),
        order: null,
      },
    ]);

    const cooking = crib([me], all, kitchen);
    const midMeal: RunningCrib = {
      ...cooking,
      critters: cooking.critters.map((critter) =>
        critter.id === "bramble"
          ? {
              ...critter,
              meal: { dish: "omelette", with: ["eggs", "cheese"], startedAt: minute - 3 },
            }
          : critter,
      ),
    };

    expect(runnerDuties(midMeal, "me", now)).toEqual([]);
  });

  it("keeps the clock running if it arrived first, and steps in if the first has gone quiet", () => {
    const first = sampleRunner({ id: "first", startedAtMs: 0, heartbeatAtMs: now });
    const lapse = runnerSettings.clockLapseSeconds * second;
    const keptAt = (ago: number) => ({
      ...crib([]).clock,
      setAtMs: now - ago,
      keptAtMs: now - ago,
    });
    const second_ = (ago: number) => crib([first, me], {}, { clock: keptAt(ago) });

    expect(runnerDuties(crib([me], all, { clock: keptAt(lapse / 4) }), "me", now)).toEqual([
      { type: "keepClock" },
    ]);
    expect(runnerDuties(second_(lapse / 4), "me", now)).not.toContainEqual({ type: "keepClock" });
    expect(runnerDuties(second_(lapse / 2), "me", now)).toContainEqual({ type: "keepClock" });
  });

  it("leaves a paused clock alone", () => {
    const paused = { ...sampleCrib().clock, speed: "pause" as const, keptAtMs: 0 };

    expect(runnerDuties(crib([me], all, { clock: paused }), "me", now)).toEqual([]);
  });

  it("clears away runners long gone, if it arrived first", () => {
    const goneFor = runnerSettings.forgetAfterSeconds * second;
    const longGone = sampleRunner({
      id: "long-gone",
      startedAtMs: 0,
      heartbeatAtMs: now - goneFor,
    });

    expect(runnerDuties(crib([me, longGone], all), "me", now)).toEqual([
      { type: "forget", runnerId: "long-gone" },
    ]);
  });
});

describe("feeding the crib's pets", () => {
  const pet = {
    id: "mochi",
    name: "Mochi",
    species: "cat",
    coat: "ginger",
    adoptedAt: 0,
    fedAt: 0,
    ate: null,
  } as const;
  // A day in, long enough for a pet fed at the start to be hungry.
  const later = 24 * 60;
  const clock = { ...sampleCrib().clock, minute: later, setAtMs: now, keptAtMs: now };
  const other = sampleRunner({ id: "other", startedAtMs: now - 30 * second, heartbeatAtMs: now });

  it("feeds a hungry pet, if it arrived first and the crib has food in for it", () => {
    const hungry = crib([me, other], all, { clock, pets: [pet], petStock: { "tuna-tin": 1 } });

    expect(runnerDuties(hungry, "me", now)).toContainEqual({
      type: "feedPet",
      petId: "mochi",
      food: "tuna-tin",
      minute: later,
      fedAt: 0,
    });
    expect(runnerDuties(hungry, "other", now)).not.toContainEqual(
      expect.objectContaining({ type: "feedPet" }),
    );
  });

  it("leaves a pet that isn't hungry yet, or has nothing in for it", () => {
    const full = crib([me], all, {
      clock,
      pets: [{ ...pet, fedAt: later }],
      petStock: { "tuna-tin": 1 },
    });
    const bare = crib([me], all, { clock, pets: [pet], petStock: { "dog-kibble": 3 } });

    for (const pets of [full, bare]) {
      expect(runnerDuties(pets, "me", now)).not.toContainEqual(
        expect.objectContaining({ type: "feedPet" }),
      );
    }
  });
});

describe("dutyKey", () => {
  it("names a duty by what it acts on, so the same one never runs twice at once", () => {
    expect(dutyKey({ type: "join" })).toBe("join");
    expect(dutyKey({ type: "claim", critterId: "pip" })).toBe("claim:pip");
    expect(dutyKey({ type: "forget", runnerId: "r" })).toBe("forget:r");
    expect(
      dutyKey({ type: "feedPet", petId: "mochi", food: "tuna-tin", minute: 9, fedAt: 0 }),
    ).toBe("feedPet:mochi");
  });
});
