import { describe, expect, it } from "vitest";

import { type BathStage, washOrder } from "@punktown/crib";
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

const furnished = (...pieces: readonly [PlacedFurniture["kind"], number, number][]) => {
  return furnishedHome(
    pieces.map(([kind, x, z], index) => ({ id: `f${index + 1}`, kind, at: p(x, z), rotation: 0 })),
    island,
  );
};

const washing = (id: string, bathing: BathStage): PlaceableCritter => {
  return { id, status: "working", activity: "writing", tending: "hygiene", bathing };
};

/** Critters that would rather a shower, and one that would rather a bath. */
const showerFans = ["pip", "bramble", "acorn", "fern", "moss"].filter(
  (id) => washOrder(id)[0] === "shower",
);
const soaker = ["clover", "hazel", "sorrel"].find((id) => washOrder(id)[0] === "bath")!;

/** A yard on an island with the sea all round it. */
const yard = yardOf({ town: townWith({}, [], nearPlots.slice(0, 80)), drawn: emptyPlan }, [], 2);

const placesOf = (critters: readonly PlaceableCritter[], nowMs = 0, home?: FurnishedHome) =>
  critterPlaces(critters, yard, nowMs, home);

describe("critterPlaces for a critter washing", () => {
  it("washes in the shower or the bath, whichever it would rather", () => {
    const home = furnished(["shower", 0, 5], ["bathtub", 3, 5]);
    const [showering, soaking] = placesOf(
      [washing(showerFans[0], "wash"), washing(soaker, "wash")],
      0,
      home,
    );

    expect(showering).toMatchObject({ place: "furniture", furnitureId: "f1", pose: "shower" });
    expect(soaking).toMatchObject({ place: "furniture", furnitureId: "f2", pose: "soak" });
  });

  it("takes the other when someone's in the one it would rather", () => {
    const home = furnished(["shower", 0, 5], ["bathtub", 3, 5]);
    const placed = placesOf(
      [washing(showerFans[0], "wash"), washing(showerFans[1], "wash")],
      0,
      home,
    );

    expect(placed.map(({ furnitureId, pose }) => [furnitureId, pose])).toEqual([
      ["f1", "shower"],
      ["f2", "soak"],
    ]);
  });

  it("dries off at the towel rail, then brushes its teeth at the basin", () => {
    const home = furnished(["shower", 0, 5], ["towel-rail", 2, 5], ["basin", 3.5, 5]);

    expect(placesOf([washing(soaker, "dry")], 0, home)[0]).toMatchObject({
      furnitureId: "f2",
      pose: "dry",
    });
    expect(placesOf([washing(soaker, "teeth")], 0, home)[0]).toMatchObject({
      furnitureId: "f3",
      pose: "brush",
    });
  });

  it("brushes at the kitchen sink with no basin, and dries off in the bath with no rail", () => {
    const home = furnished(["bathtub", 0, 5], ["sink", 3, 5]);

    expect(placesOf([washing(soaker, "teeth")], 0, home)[0]).toMatchObject({
      furnitureId: "f2",
      pose: "brush",
    });
    expect(placesOf([washing(soaker, "dry")], 0, home)[0]).toMatchObject({
      furnitureId: "f1",
      pose: "dry",
    });
  });

  it("splashes in the sea with nowhere at home to wash, and dries off there", () => {
    const [splashing] = placesOf([washing(soaker, "wash")]);
    const [drying] = placesOf([washing(soaker, "dry")]);

    expect(splashing).toMatchObject({
      place: "need",
      pose: "splash",
      spot: yard.swimming[0],
    });
    expect(drying).toMatchObject({ place: "need", pose: "dry" });
  });
});
