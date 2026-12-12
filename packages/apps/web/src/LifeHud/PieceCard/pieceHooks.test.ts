import { describe, expect, it } from "vitest";

import { furnitureSpecs, lookAgainTitle, type QueuedTask, wireUpTitle } from "@cribbit/crib";
import type { StoredHook } from "@cribbit/crib/firestore";
import { taskReviewDefaults } from "@cribbit/models";

import { sampleCrib } from "../../crib/sampleCrib.test-utils";
import type { PlacedFurniture } from "../../furniture/footprint";
import { askers, pieceHooks } from "./pieceHooks";

const calendar: PlacedFurniture = {
  id: "cal-1",
  kind: "calendar",
  at: { x: 1, z: 4 },
  rotation: 0,
};
const plant: PlacedFurniture = {
  id: "fern",
  kind: "potted-plant",
  at: { x: 2, z: 4 },
  rotation: 0,
};
const today = furnitureSpecs.calendar.hooks[0];
const crib = sampleCrib();
const pip = crib.critters[0];

const hookOn = (piece: PlacedFurniture, changes: Partial<StoredHook> = {}): StoredHook => {
  return {
    furnitureId: piece.id,
    hook: furnitureSpecs[piece.kind].hooks[0].key,
    value: "Stand-up at 10",
    wiring: "Google Calendar: today's events",
    everyMinutes: 60,
    critterId: pip.id,
    setAtMs: 0,
    ...changes,
  };
};

const task = (title: string, state: QueuedTask["state"]): QueuedTask => {
  return {
    id: "t1",
    critterId: pip.id,
    title,
    state,
    order: 1,
    updatedAtMs: 0,
    ...taskReviewDefaults,
  };
};

describe("pieceHooks", () => {
  it("says what a hook is for before anyone wires it up", () => {
    expect(pieceHooks(calendar, { ...crib, hooks: [], tasks: [] })).toEqual([
      {
        key: "today",
        label: "What's on today",
        hint: today.hint,
        shows: null,
        value: null,
        wiring: null,
        kept: null,
        inHand: null,
        wireUp: wireUpTitle("calendar", today, "cal-1"),
      },
    ]);
  });

  it("writes out what a wired hook shows, who wired it, and how often it's looked up", () => {
    const [row] = pieceHooks(calendar, { ...crib, hooks: [hookOn(calendar)], tasks: [] });

    expect(row).toMatchObject({
      shows: "Stand-up at 10",
      wiring: "Google Calendar: today's events",
      kept: `Wired by ${pip.name}, looked up again every hour`,
    });
    expect(
      pieceHooks(calendar, {
        ...crib,
        hooks: [hookOn(calendar, { everyMinutes: 0 }), hookOn(plant)],
        tasks: [],
      })[0].kept,
    ).toBe(`Wired by ${pip.name}, set once`);
    expect(
      pieceHooks(calendar, {
        ...crib,
        hooks: [hookOn(calendar, { everyMinutes: 180 })],
        tasks: [],
      })[0].kept,
    ).toBe(`Wired by ${pip.name}, looked up again every 3 hours`);
    expect(
      pieceHooks(plant, { ...crib, hooks: [hookOn(plant, { value: "92" })], tasks: [] })[0].shows,
    ).toBe("92 of 100");
  });

  it("says who has a hook in hand while a task to wire or look it up is still to do", () => {
    const wiring = task(wireUpTitle("calendar", today, "cal-1"), "active");
    const looking = task(lookAgainTitle("calendar", today, "cal-1"), "queued");

    expect(pieceHooks(calendar, { ...crib, hooks: [], tasks: [wiring] })[0].inHand).toBe(pip.name);
    expect(pieceHooks(calendar, { ...crib, hooks: [], tasks: [looking] })[0].inHand).toBe(pip.name);
    expect(
      pieceHooks(calendar, { ...crib, hooks: [], tasks: [{ ...wiring, state: "done" }] })[0].inHand,
    ).toBeNull();
  });
});

describe("askers", () => {
  it("offers only critters with an agent, which only a checkout's critters have", () => {
    expect(askers(crib.critters)).toEqual([]);
    expect(askers([{ ...pip, home: "burrow-home" }, crib.critters[1]])).toEqual([
      { id: pip.id, name: pip.name },
    ]);
  });
});
