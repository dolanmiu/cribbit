import { describe, expect, it } from "vitest";

import { furnishedHome, isTaken, type PlacedFurniture } from "@punktown/crib/ground";
import { island } from "@punktown/crib/testing/sampleTown";

import { p } from "../../building/planFixtures.test-utils";
import type { PlaceableCritter } from "./critterPlaces";
import {
  crowdOf,
  errandAt,
  needSpot,
  placesOf,
  working,
  yardAmong,
} from "./critterPlaces.test-utils";
import { cookingAt } from "./kitchenPlaces";

/** The crib furnished with `pieces`, standing on open ground and facing +z. */
const furnished = (...pieces: readonly [PlacedFurniture["kind"], number, number][]) => {
  return furnishedHome(
    pieces.map(([kind, x, z], index) => ({ id: `f${index + 1}`, kind, at: p(x, z), rotation: 0 })),
    island,
  );
};

const onBreak = (id: string, tending: PlaceableCritter["tending"]): PlaceableCritter => {
  return { id, status: "working", activity: "writing", tending };
};

describe("critterPlaces in a furnished crib", () => {
  it("uses its agent's tool at the piece it was sent to, and nobody else takes its place", () => {
    const home = furnished(["tea-table", 0, 5]);
    const [first, second] = home.seats;
    const [visiting, working1] = placesOf(
      [
        onBreak("a", "social"),
        { ...working("b", "reading"), workingAt: "f1", errand: errandAt(first.at) },
      ],
      0,
      home,
    );

    expect(working1).toMatchObject({ place: "furniture", furnitureId: "f1", spot: first.at });
    expect(visiting).toMatchObject({ place: "furniture", furnitureId: "f1", spot: second.at });
  });

  it("does at each piece what its tools are for", () => {
    const home = furnished(["kanban-board", 0, 5], ["calendar", 3, 5], ["filing-cabinet", 6, 5]);
    const poses = home.pieces.map(
      ({ id, at }) =>
        placesOf([{ ...working("a", null), workingAt: id, errand: errandAt(at) }], 0, home)[0].pose,
    );

    expect(poses).toEqual(["post", "read", "rummage"]);
  });

  it("naps in a built bed, up off the ground, and sends anyone else to the nap mats", () => {
    const home = furnished(["bed", 0, 5]);
    const [first, second] = placesOf([onBreak("a", "energy"), onBreak("b", "energy")], 0, home);

    expect(first).toMatchObject({ place: "furniture", pose: "nap", furnitureId: "f1" });
    expect(first.rise).toBeGreaterThan(0);
    expect(second).toMatchObject({
      place: "need",
      rise: 0,
      spot: needSpot("energy", 0, yardAmong(home)),
    });
  });

  it("thinks at its desk, leaving the armchair to someone getting cosy", () => {
    const home = furnished(["armchair", 0, 5]);
    const [thinker, cosy] = placesOf([working("a", "thinking"), onBreak("b", "comfort")], 0, home);

    expect(thinker).toMatchObject({
      place: "desk",
      pose: "ponder",
      spot: yardAmong(home).desks[0].spot,
    });
    expect(cosy).toMatchObject({ place: "furniture", pose: "cosy", furnitureId: "f1" });
  });

  it("makes a meal at the kitchen's pieces step by step, carrying it from one to the next", () => {
    const omelette = { dish: "omelette", with: ["eggs", "cheese"], startedAt: 100 } as const;
    const home = furnished(
      ["fridge", 0, 5],
      ["mixer", 2, 5],
      ["stove", 4, 5],
      ["kitchen-counter", 6, 5],
      ["dining-table", 0, 1],
      ["sink", 8, 5],
    );
    const at = (minute: number) =>
      placesOf([{ ...onBreak("a", "hunger"), cooking: cookingAt(omelette, minute) }], 0, home)[0];

    expect([100, 104, 109, 114, 116, 128].map((minute) => at(minute).furnitureId)).toEqual([
      "f1",
      "f2",
      "f3",
      "f4",
      "f5",
      "f6",
    ]);
    expect([100, 104, 109, 114, 116, 128].map((minute) => at(minute).pose)).toEqual([
      "fetch",
      "stir",
      "stir",
      "serve",
      "eat",
      "wash",
    ]);
    expect([100, 104, 109, 114, 116, 128].map((minute) => at(minute).holding)).toEqual([
      null,
      "groceries",
      "bowl",
      "pan",
      "plate",
      "dirty-plate",
    ]);
  });

  it("eats standing up at the counter with nowhere to sit, and washes up there with no sink", () => {
    const cereal = { dish: "cereal", with: ["cereal", "milk"], startedAt: 0 } as const;
    const home = furnished(["pantry", 0, 5], ["kitchen-counter", 3, 5]);
    const at = (minute: number) =>
      placesOf([{ ...onBreak("a", "hunger"), cooking: cookingAt(cereal, minute) }], 0, home)[0];

    expect(at(8)).toMatchObject({ furnitureId: "f2", pose: "eat" });
    expect(at(18)).toMatchObject({ furnitureId: "f2", pose: "wash" });
  });

  it("seats the household together at the table for their meals", () => {
    const meal = { dish: "salad", with: ["lettuce", "tomato"], startedAt: 0 } as const;
    const diners = placesOf(
      ["a", "b", "c"].map((id) => ({ ...onBreak(id, "hunger"), cooking: cookingAt(meal, 10) })),
      0,
      furnished(["dining-table", 0, 5]),
    );

    expect(diners.map(({ furnitureId }) => furnitureId)).toEqual(["f1", "f1", "f1"]);
  });

  it("has its meal at the picnic table when the crib can't cook it", () => {
    const curry = { dish: "curry", with: ["chickpeas", "rice"], startedAt: 0 } as const;
    const home = furnished(["fridge", 0, 5]);
    const [critter] = placesOf(
      [{ ...onBreak("a", "hunger"), cooking: cookingAt(curry, 10) }],
      0,
      home,
    );

    expect(critter).toMatchObject({
      place: "need",
      pose: "snack",
      spot: needSpot("hunger", 0, yardAmong(home)),
    });
  });

  it("keeps resting and waiting critters off ground the furniture covers", () => {
    const home = furnished(["tea-table", 0.4, 4.4], ["toy-chest", 3, 3.6], ["bathtub", -1.4, 3.6]);
    const outdoors = placesOf(crowdOf(24), 0, home).filter(
      ({ place }) => place === "rest" || place === "you",
    );

    expect(outdoors.length).toBeGreaterThan(10);
    expect(outdoors.filter(({ spot }) => isTaken(home, spot))).toEqual([]);
  });
});
