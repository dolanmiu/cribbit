import type { ShopKind } from "@punktown/models";

import type { FurnitureSpec } from "./catalogue";
import { inFront } from "./seats";

/** The play aisle's pieces, by kind. */
type PlayKind = Extract<ShopKind, "toy-chest" | "tv" | "pool-table" | "swimming-pool">;

/** A quarter turn, for a seat at the end of a piece facing along it. */
const quarter = Math.PI / 2;

/** How far a critter swimming in the pool sinks below the lawn, so the water comes to its shoulders. */
const swimDepth = -0.36;

/**
 * Everything the play aisle sells, for a critter's fun: a chest of toys, a
 * television, a pool table and a swimming pool. A critter watches the
 * television from a sofa that faces it (the meadow finds one), or else sits
 * on the floor in front of it; it plays pool from either end of the table or
 * its front; and it steps into the swimming pool over its low front edge,
 * as it does into a bath, so the pool blocks only its back and sides.
 */
export const playSpecs: Readonly<Record<PlayKind, FurnitureSpec>> = {
  "toy-chest": {
    name: "Toy chest",
    blurb: "A chest of toys to play with",
    aisle: "play",
    width: 0.7,
    depth: 0.45,
    blocks: "all sides",
    uses: [{ need: "fun" }],
    seats: inFront(0.6, [-0.22, 0.22]),
    hooks: [],
  },
  tv: {
    name: "Television",
    blurb: "A television on a low cabinet, to watch from a sofa",
    aisle: "play",
    width: 1.1,
    depth: 0.4,
    blocks: "all sides",
    uses: [{ need: "fun" }],
    seats: inFront(1.3, [-0.32, 0.32]),
    hooks: [],
  },
  "pool-table": {
    name: "Pool table",
    blurb: "A green baize table for a game of pool",
    aisle: "play",
    width: 1.6,
    depth: 0.95,
    blocks: "all sides",
    uses: [{ need: "fun" }],
    seats: [
      { x: -1.25, z: 0, facing: quarter, rise: 0 },
      { x: 1.25, z: 0, facing: -quarter, rise: 0 },
      ...inFront(0.95),
    ],
    hooks: [],
  },
  "swimming-pool": {
    name: "Swimming pool",
    blurb: "A pool sunk into the lawn, big enough for a few to swim in",
    aisle: "play",
    width: 2.4,
    depth: 1.6,
    blocks: "back and sides",
    uses: [{ need: "fun" }],
    // In the water, sunk to their shoulders, having stepped in over the low front edge,
    // each far enough from the edge for its ripples to stay on the water.
    seats: [
      { x: -0.58, z: 0.15, facing: 0.4, rise: swimDepth },
      { x: 0.58, z: -0.1, facing: -0.5, rise: swimDepth },
      { x: 0, z: -0.18, facing: 0.1, rise: swimDepth },
    ],
    hooks: [],
  },
};
