import { describe, expect, it } from "vitest";

import { funOrder, outdoorPastime } from "@punktown/crib";
import {
  emptyPlan,
  type FurnishedHome,
  furnishedHome,
  type PlacedFurniture,
  yardOf,
} from "@punktown/crib/ground";
import { island, nearPlots, townWith } from "@punktown/crib/testing/sampleTown";

import { p } from "../../building/planFixtures.test-utils";
import { critterPlaces, type PlaceableCritter } from "./critterPlaces";

type Placing = readonly [PlacedFurniture["kind"], number, number, number?];

const furnished = (...pieces: readonly Placing[]) => {
  return furnishedHome(
    pieces.map(([kind, x, z, rotation = 0], index) => ({
      id: `f${index + 1}`,
      kind,
      at: p(x, z),
      rotation,
    })),
    island,
  );
};

const bored = (id: string, sentTo: string | null = null): PlaceableCritter => {
  return { id, status: "complete", activity: null, tending: "fun", sentTo };
};

/** A few critters, among whom some would rather swim in the sea and some chase butterflies. */
const critterIds = ["pip", "clover", "bramble", "acorn", "fern", "moss", "hazel", "sorrel"];

/** A yard on an island with the sea all round it. */
const yard = yardOf({ town: townWith({}, [], nearPlots.slice(0, 80)), drawn: emptyPlan }, [], 3);

const placesOf = (critters: readonly PlaceableCritter[], nowMs = 0, home?: FurnishedHome) =>
  critterPlaces(critters, yard, nowMs, home);

describe("critterPlaces for a critter having fun", () => {
  it("watches the television from the sofa facing it, then from the floor in front of it", () => {
    // The sofa stands across from the television, turned round to face it.
    const home = furnished(["tv", 0, 5], ["sofa", 0, 7.5, Math.PI]);
    const [first, second, third] = placesOf([bored("a"), bored("b"), bored("c")], 0, home);

    expect(first).toMatchObject({
      place: "furniture",
      furnitureId: "f2",
      watching: "f1",
      pose: "watch",
    });
    expect(first.rise).toBeGreaterThan(0);
    expect(second).toMatchObject({ furnitureId: "f2", watching: "f1", pose: "watch" });
    expect(third).toMatchObject({ furnitureId: "f1", pose: "watch", rise: 0 });
    expect(third.watching).toBeUndefined();
  });

  it("sits on the floor to watch when the sofa faces away from the screen", () => {
    const [watcher] = placesOf([bored("a")], 0, furnished(["tv", 0, 5], ["sofa", 0, 7.5]));

    expect(watcher).toMatchObject({ furnitureId: "f1", pose: "watch" });
  });

  it("plays pool with a cue, or swims in the pool, whichever it was sent to", () => {
    const home = furnished(["pool-table", 0, 5], ["swimming-pool", 5, 5]);
    const [playing, swimming] = placesOf([bored("pip", "f1"), bored("clover", "f2")], 0, home);

    expect(playing).toMatchObject({ place: "furniture", furnitureId: "f1", pose: "cue" });
    expect(swimming).toMatchObject({ place: "furniture", furnitureId: "f2", pose: "swim" });
    expect(swimming.rise).toBeLessThan(0);
  });

  it("goes to the piece for fun it likes best, each critter its own", () => {
    const home = furnished(["tv", 0, 5], ["pool-table", 5, 5]);
    const kinds = home.pieces.map(({ kind }) => kind);

    critterIds.forEach((id) => {
      const [placed] = placesOf([bored(id)], 0, home);
      const favourite = home.pieces.find(({ kind }) => kind === funOrder(id, kinds)[0]);

      expect(placed.furnitureId).toBe(favourite?.id);
    });
    expect(new Set(critterIds.map((id) => funOrder(id, kinds)[0])).size).toBe(2);
  });

  it("swims in the sea or chases butterflies, with nothing built for fun", () => {
    const swimmer = critterIds.find((id) => outdoorPastime(id) === "sea")!;
    const chaser = critterIds.find((id) => outdoorPastime(id) === "butterflies")!;
    const [swimming, chasing] = placesOf([bored(swimmer), bored(chaser)]);

    expect(swimming).toMatchObject({ place: "need", pose: "swim", spot: yard.swimming[0] });
    expect(chasing).toMatchObject({
      place: "need",
      pose: "play",
      spot: yard.breaks.fun?.seats[0].at,
    });
  });

  it("goes where it was sent for another need too, such as a nap in bed", () => {
    const home = furnished(["bed", 0, 5], ["sofa", 4, 5]);
    const sent: PlaceableCritter = {
      id: "pip",
      status: "complete",
      activity: null,
      tending: "energy",
      sentTo: "f1",
    };
    const [napping] = placesOf([sent], 0, home);

    expect(napping).toMatchObject({ place: "furniture", furnitureId: "f1", pose: "nap" });
  });
});
