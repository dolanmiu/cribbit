import type { ShopKind } from "@punktown/models";

import type { FurnitureHolds, FurnitureSpec, KitchenStep } from "./catalogue";
import { inFront } from "./seats";

/** The kitchen's pieces, by kind. */
type KitchenKind = Extract<
  ShopKind,
  | "fridge"
  | "freezer"
  | "pantry"
  | "kitchen-counter"
  | "mixer"
  | "stove"
  | "oven"
  | "microwave"
  | "sink"
  | "dining-table"
>;

/**
 * A solid kitchen piece a critter stands in front of, `width` across and
 * `depth` deep, with room for one at a time unless `across` says more.
 */
const appliance = (
  name: string,
  blurb: string,
  [width, depth]: readonly [number, number],
  step: KitchenStep | null,
  across: readonly number[] = [0],
): FurnitureSpec => ({
  name,
  blurb,
  aisle: "kitchen",
  width,
  depth,
  blocks: "all sides",
  uses: step === null ? [] : [{ kitchen: step }],
  seats: inFront(depth / 2 + 0.35, across),
  hooks: [],
});

/** A piece that keeps groceries, which a critter making a meal takes them out of. */
const store = (
  name: string,
  blurb: string,
  size: readonly [number, number],
  holds: FurnitureHolds,
): FurnitureSpec => ({ ...appliance(name, blurb, size, "fetch"), holds });

/** How far from a dining table's middle its chairs stand, either side. */
const chairReach = 0.75;

/** How high a critter sits on a dining chair. */
const chairRise = 0.18;

/**
 * Everything the kitchen aisle sells: somewhere to keep each kind of food,
 * somewhere to prepare it, somewhere to cook it, a table to eat it at and a
 * sink to wash up in after. A counter is also where a meal is plated, and
 * where a critter with no seat at the table eats standing up.
 */
export const kitchenSpecs: Readonly<Record<KitchenKind, FurnitureSpec>> = {
  fridge: store("Fridge", "A tall fridge that keeps food cold", [0.7, 0.6], {
    keeping: "chilled",
    room: 30,
  }),
  freezer: store("Freezer", "A chest freezer for frozen food", [0.9, 0.6], {
    keeping: "frozen",
    room: 24,
  }),
  pantry: store("Pantry", "A tall cupboard of shelves for dry food and tins", [0.8, 0.4], {
    keeping: "dry",
    room: 40,
  }),
  "kitchen-counter": {
    ...appliance(
      "Counter",
      "A worktop with a chopping board, to prepare food and eat standing up",
      [1, 0.6],
      "chop",
      [-0.25, 0.25],
    ),
    uses: [{ kitchen: "chop" }, { kitchen: "serve" }],
  },
  mixer: appliance(
    "Stand mixer",
    "A stand mixer on a worktop, for batters, doughs and smoothies",
    [0.6, 0.6],
    "mix",
  ),
  stove: appliance(
    "Stove",
    "A hob with a pan on, for frying, boiling and simmering",
    [0.65, 0.6],
    "hob",
  ),
  oven: appliance("Oven", "An oven for baking and roasting", [0.65, 0.6], "oven"),
  microwave: appliance(
    "Microwave",
    "A microwave on a cupboard, for warming things up quickly",
    [0.55, 0.5],
    "microwave",
  ),
  sink: appliance(
    "Sink",
    "A sink and a drying rack, to wash the dishes after a meal",
    [0.8, 0.6],
    "wash",
  ),
  "dining-table": {
    name: "Dining table",
    blurb: "A table with four chairs, to eat sitting down together",
    aisle: "kitchen",
    width: 1.2,
    depth: 0.8,
    blocks: "all sides",
    uses: [{ kitchen: "dine" }],
    seats: [-0.3, 0.3].flatMap((x) => [
      { x, z: chairReach, facing: Math.PI, rise: chairRise },
      { x, z: -chairReach, facing: 0, rise: chairRise },
    ]),
    hooks: [],
  },
};
