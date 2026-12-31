import type { ShopKind } from "@punktown/models";

import type { FurnitureSpec } from "./catalogue";
import { inFront, inside } from "./seats";

/** The bathroom's pieces, by kind. */
type BathroomKind = Extract<ShopKind, "bathtub" | "shower" | "basin" | "towel-rail">;

/**
 * Everything the bathroom aisle sells, in the order a critter washing uses
 * it: a bath or a shower to wash in, a towel rail to dry off at, and a basin
 * to brush its teeth at. A critter gets into a bath or a shower from the
 * front, as it does a bed, so they block only their back and sides; it sits
 * down in the bath, whose sides hide it to its middle.
 */
export const bathroomSpecs: Readonly<Record<BathroomKind, FurnitureSpec>> = {
  bathtub: {
    name: "Bathtub",
    blurb: "A deep tub for a long bubble bath",
    aisle: "bathroom",
    width: 1.4,
    depth: 1,
    blocks: "back and sides",
    uses: [{ bathroom: "bath" }],
    seats: inside(0),
    hooks: [],
  },
  shower: {
    name: "Shower",
    blurb: "A tiled shower with a curtain, for a quick hot wash",
    aisle: "bathroom",
    width: 1.05,
    depth: 1.05,
    blocks: "back and sides",
    uses: [{ bathroom: "shower" }],
    seats: inside(0.04),
    hooks: [],
  },
  basin: {
    name: "Basin",
    blurb: "A basin and a mirror, for brushing teeth",
    aisle: "bathroom",
    width: 0.55,
    depth: 0.4,
    blocks: "all sides",
    uses: [{ bathroom: "teeth" }],
    // Back from the bowl a little, so a critter's toothbrush clears it.
    seats: inFront(0.68),
    hooks: [],
  },
  "towel-rail": {
    name: "Towel rail",
    blurb: "A rail of fluffy towels, for drying off",
    aisle: "bathroom",
    width: 0.6,
    depth: 0.2,
    blocks: "all sides",
    uses: [{ bathroom: "dry" }],
    seats: inFront(0.45),
    hooks: [],
  },
};
