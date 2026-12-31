import type { ShopKind } from "@punktown/models";

import type { FurnitureSpec } from "./catalogue";
import { inFront } from "./seats";

/** The tanks aisle's pieces, by kind. */
type TankKind = Extract<
  ShopKind,
  "fishbowl" | "fish-tank" | "aquarium" | "moss-jar" | "terrarium" | "vivarium"
>;

/**
 * Everything the tanks aisle sells: an aquarium of fish in three sizes, and
 * a terrarium of plants and little creatures in three more. Critters gather
 * at the glass to watch for fun, more of them at a bigger tank. Each keeps
 * a habitat someone tends: its fish fed or its plants misted, and the glass
 * cleaned now and then.
 */
export const tankSpecs: Readonly<Record<TankKind, FurnitureSpec>> = {
  fishbowl: {
    name: "Fishbowl",
    blurb: "A round bowl on a stand, with a goldfish going round and round",
    aisle: "tanks",
    width: 0.65,
    depth: 0.65,
    blocks: "all sides",
    uses: [{ need: "fun" }],
    seats: inFront(0.75),
    hooks: [],
    habitat: "aquarium",
  },
  "fish-tank": {
    name: "Fish tank",
    blurb: "A tank of little fish on a cabinet, with plants and a castle",
    aisle: "tanks",
    width: 1.1,
    depth: 0.45,
    blocks: "all sides",
    uses: [{ need: "fun" }],
    seats: inFront(0.65, [-0.28, 0.28]),
    hooks: [],
    habitat: "aquarium",
  },
  aquarium: {
    name: "Aquarium",
    blurb: "A long aquarium of coral and a shoal of fish, with a treasure chest",
    aisle: "tanks",
    width: 2,
    depth: 0.55,
    blocks: "all sides",
    uses: [{ need: "fun" }],
    seats: inFront(0.7, [-0.6, 0, 0.6]),
    hooks: [],
    habitat: "aquarium",
  },
  "moss-jar": {
    name: "Moss jar",
    blurb: "A glass jar of moss and a toadstool on a little stand",
    aisle: "tanks",
    width: 0.55,
    depth: 0.55,
    blocks: "all sides",
    uses: [{ need: "fun" }],
    seats: inFront(0.7),
    hooks: [],
    habitat: "terrarium",
  },
  terrarium: {
    name: "Terrarium",
    blurb: "A glass house of ferns and moss, with a snail on its rounds",
    aisle: "tanks",
    width: 0.95,
    depth: 0.55,
    blocks: "all sides",
    uses: [{ need: "fun" }],
    seats: inFront(0.7, [-0.25, 0.25]),
    hooks: [],
    habitat: "terrarium",
  },
  vivarium: {
    name: "Vivarium",
    blurb: "A big glass case with a branch, a pool and a gecko to watch",
    aisle: "tanks",
    width: 1.6,
    depth: 0.65,
    blocks: "all sides",
    uses: [{ need: "fun" }],
    seats: inFront(0.75, [-0.45, 0, 0.45]),
    hooks: [],
    habitat: "terrarium",
  },
};
