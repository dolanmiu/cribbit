import { describe, expect, it } from "vitest";

import type { StoredOrder } from "../orders/order";
import { activityOf } from "./doing";
import { funOrder, outdoorPastime, pastimeIn } from "./fun";
import type { CritterNeeds } from "./needs";

const levels = { hunger: 60, energy: 60, fun: 60, social: 60, hygiene: 60, comfort: 60 };
const tending = (need: CritterNeeds["tending"]): CritterNeeds => ({ levels, tending: need });
const sentTo = (furnitureId: string, errand: StoredOrder["errand"]): StoredOrder => {
  return { furnitureId, errand, startedAt: 100, minutes: 30 };
};
const furniture = [
  { id: "tv-1", kind: "tv" as const },
  { id: "pool-1", kind: "pool-table" as const },
  { id: "bed-1", kind: "bed" as const },
  { id: "bath-1", kind: "bathtub" as const },
  { id: "shower-1", kind: "shower" as const },
];
const tanks = [
  ...furniture,
  { id: "tank-1", kind: "aquarium" as const },
  { id: "jar-1", kind: "moss-jar" as const },
];

describe("what a critter does for fun", () => {
  it("has favourites of its own among the pieces for fun, and goes out with none", () => {
    const kinds = furniture.map(({ kind }) => kind);
    const favourites = ["pip", "clover", "bramble", "fern"].map((id) => funOrder(id, kinds)[0]);

    expect(new Set(favourites)).toEqual(new Set(["tv", "pool-table"]));
    expect(funOrder("pip", ["bed", "rug"])).toEqual([]);
    expect(pastimeIn("pip", [])).toBe(outdoorPastime("pip"));
    expect(
      new Set(["pip", "clover", "bramble", "fern", "moss", "sorrel"].map(outdoorPastime)),
    ).toEqual(new Set(["butterflies", "pond"]));
  });
});

describe("activityOf", () => {
  const pip = { id: "pip", meal: null, order: null };

  it("says what a critter sent somewhere is doing there", () => {
    expect(
      activityOf({ ...pip, order: sentTo("tv-1", "fun") }, tending("fun"), 110, furniture),
    ).toBe("Watching the television");
    expect(
      activityOf({ ...pip, order: sentTo("pool-1", "fun") }, tending("fun"), 110, furniture),
    ).toBe("Playing pool");
    expect(
      activityOf({ ...pip, order: sentTo("bed-1", "energy") }, tending("energy"), 110, furniture),
    ).toBe("Taking a nap");
  });

  it("watches the fish at a tank, and peers into a terrarium", () => {
    expect(activityOf({ ...pip, order: sentTo("tank-1", "fun") }, tending("fun"), 110, tanks)).toBe(
      "Watching the fish",
    );
    expect(activityOf({ ...pip, order: sentTo("jar-1", "fun") }, tending("fun"), 110, tanks)).toBe(
      "Peering into the terrarium",
    );
  });

  it("washes one sent to the bath in the bath, whichever it would rather", () => {
    const toBath = { ...pip, order: sentTo("bath-1", "hygiene") };
    const toShower = { ...pip, order: sentTo("shower-1", "hygiene") };

    expect(activityOf(toBath, tending("hygiene"), 100, furniture)).toBe("Having a bubble bath");
    expect(activityOf(toShower, tending("hygiene"), 100, furniture)).toBe("Taking a shower");
  });

  it("says what one that went by itself plays at, and nothing more for a plain need or its work", () => {
    const kinds = furniture.map(({ kind }) => kind);
    const played = activityOf(pip, tending("fun"), 110, furniture);

    expect(played).toBe(
      funOrder("pip", kinds)[0] === "tv" ? "Watching the television" : "Playing pool",
    );
    expect(activityOf(pip, tending("energy"), 110, furniture)).toBeNull();
    expect(activityOf(pip, tending(null), 110, furniture)).toBeNull();
  });

  it("says what step of a meal a critter is at, whatever sent it", () => {
    const cooking = {
      ...pip,
      meal: { dish: "omelette" as const, with: ["eggs" as const], startedAt: 100 },
    };

    expect(activityOf(cooking, tending("hunger"), 101, furniture)).toMatch(
      /^Fetching what goes in/,
    );
  });
});
