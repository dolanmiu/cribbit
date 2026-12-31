import { describe, expect, it } from "vitest";

import { freeWillSettings } from "@punktown/models";

import { sampleCrib, sampleRunner } from "../sampleCrib.test-utils";
import {
  callsLeft,
  callsToday,
  changeFreeWill,
  type FreeWillContents,
  freeWillOf,
  usualFreeWill,
} from "./freeWill";

const midnight = 1_000_000;
const call = { kind: "call", nowMs: midnight - 10, untilMs: midnight } as const;

describe("a critter's calls of its own accord", () => {
  it("makes as many a day as its person lets it, then starts again at midnight", () => {
    const two: FreeWillContents = { ...usualFreeWill, dailyLimit: 2 };
    const once = changeFreeWill(two, call) ?? two;
    const twice = changeFreeWill(once, call) ?? two;

    expect(callsLeft(once, call.nowMs)).toBe(1);
    expect(callsToday(twice, call.nowMs)).toBe(2);
    expect(changeFreeWill(twice, call)).toBeNull();

    expect(callsLeft(twice, midnight)).toBe(2);
    expect(
      changeFreeWill(twice, { kind: "call", nowMs: midnight, untilMs: 2 * midnight }),
    ).toMatchObject({ calls: 1, callsUntilMs: 2 * midnight });
  });

  it("makes none with its free will off, and no more once its limit drops below what it's made", () => {
    const busy = { ...usualFreeWill, calls: 8, callsUntilMs: midnight };

    expect(changeFreeWill({ ...usualFreeWill, dailyLimit: 0 }, call)).toBeNull();
    expect(callsLeft({ ...busy, dailyLimit: 5 }, call.nowMs)).toBe(0);
    expect(changeFreeWill(busy, { kind: "limit", dailyLimit: 50 })).toMatchObject({
      dailyLimit: 50,
      calls: 8,
    });
  });

  it("keeps its latest few choices, newest first", () => {
    const chosen = Array.from({ length: freeWillSettings.mostKept + 2 }, (_, atMs) => ({
      did: `Choice ${atMs}`,
      thought: "",
      atMs,
    })).reduce<FreeWillContents>(
      (freeWill, whim) => changeFreeWill(freeWill, { kind: "chose", whim }) ?? freeWill,
      usualFreeWill,
    );

    expect(chosen.lately).toHaveLength(freeWillSettings.mostKept);
    expect(chosen.lately[0].did).toBe("Choice 6");
  });
});

describe("freeWillOf", () => {
  const written = [{ ...usualFreeWill, dailyLimit: 0, critterId: "pip", writtenBy: "ada" }];
  const cribRunBy = (uid: string) => {
    const crib = sampleCrib();

    return {
      runners: [sampleRunner({ id: "runner-1", uid })],
      critters: crib.critters.map((critter) => ({ ...critter, runner: "runner-1" })),
    };
  };

  it("goes by what whoever runs the critter said, and by the usual until they have", () => {
    const now = Date.now();

    expect(freeWillOf(cribRunBy("ada"), written, "pip", now).dailyLimit).toBe(0);
    expect(freeWillOf(cribRunBy("sam"), written, "pip", now)).toBe(usualFreeWill);
    expect(freeWillOf(cribRunBy("ada"), written, "clover", now)).toBe(usualFreeWill);
  });
});
