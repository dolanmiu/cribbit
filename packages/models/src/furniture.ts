import { type GroundPoint, groundPointSpec, storeySpec } from "./ground";
import { limits } from "./limits";
import type { DocumentSchema, Timestamp } from "./schema";
import { isTreasure, type TreasureKind, treasureKinds } from "./treasure";

/**
 * Every piece there is to buy, by the id stored in `kind`. What each is and
 * does is the catalogue's business (`furnitureSpecs` in `@punktown/crib`);
 * listing them here lets the rules refuse a piece nobody could draw.
 */
export const shopKinds = [
  "bookshelf",
  "filing-cabinet",
  "workbench",
  "letterbox",
  "calendar",
  "bed",
  "snack-table",
  "armchair",
  "bathtub",
  "toy-chest",
  "tea-table",
  "beanbag",
  "potted-plant",
  "rug",
  "kanban-board",
  "whiteboard",
  "fridge",
  "freezer",
  "pantry",
  "kitchen-counter",
  "mixer",
  "stove",
  "oven",
  "microwave",
  "sink",
  "dining-table",
  "shower",
  "basin",
  "towel-rail",
  "sofa",
  "tv",
  "pool-table",
  "swimming-pool",
  "fishbowl",
  "fish-tank",
  "aquarium",
  "moss-jar",
  "terrarium",
  "vivarium",
] as const;

export type ShopKind = (typeof shopKinds)[number];

/** Every piece that can stand in a crib: those bought, and the treasures a crib finds. */
export const furnitureKinds = [...shopKinds, ...treasureKinds] as const;

export type FurnitureKind = ShopKind | TreasureKind;

/**
 * What each piece costs in acorns, which a crib earns by finishing tasks (see
 * `acornSettings`). Prices live beside the kinds, not in the catalogue, so the
 * rules can charge for a piece and give the same back when it's put away.
 * Small things for a corner cost little; pieces agents work at, the biggest
 * pieces to rest in, the kitchen's big appliances, a games table or a pool
 * to play in, and the biggest tanks cost most.
 */
export const furniturePrices: Readonly<Record<ShopKind, number>> = {
  bookshelf: 30,
  "filing-cabinet": 30,
  workbench: 35,
  letterbox: 20,
  calendar: 25,
  bed: 40,
  "snack-table": 25,
  armchair: 30,
  bathtub: 45,
  "toy-chest": 25,
  "tea-table": 30,
  beanbag: 20,
  "potted-plant": 10,
  rug: 15,
  "kanban-board": 40,
  whiteboard: 40,
  fridge: 45,
  freezer: 35,
  pantry: 30,
  "kitchen-counter": 25,
  mixer: 30,
  stove: 40,
  oven: 40,
  microwave: 25,
  sink: 30,
  "dining-table": 45,
  shower: 40,
  basin: 25,
  "towel-rail": 15,
  sofa: 35,
  tv: 40,
  "pool-table": 50,
  "swimming-pool": 60,
  fishbowl: 20,
  "fish-tank": 45,
  aquarium: 75,
  "moss-jar": 15,
  terrarium: 35,
  vivarium: 65,
};

/** What putting a piece down costs: its price, or nothing for a treasure, which is found instead. */
export const costOf = (kind: FurnitureKind): number => {
  return isTreasure(kind) ? 0 : furniturePrices[kind];
};

/**
 * Something placed in the crib, under `cribs/{cribId}/furniture/{itemId}`. Each
 * piece is a document of its own, unlike walls: pieces stand alone, so two
 * players moving different pieces never touch the same document.
 */
export type FurnitureDocument = {
  /** Which piece from the catalogue it is. */
  readonly kind: FurnitureKind;
  /** The middle of the ground it covers. */
  readonly at: GroundPoint;
  /**
   * Which way it faces, in radians from facing +z. Buy mode turns pieces a
   * quarter at a time, so each covers a square-cornered patch of ground.
   */
  readonly rotation: number;
  /** The storey it stands on, counting up from the ground's, 0, which is what's meant with none said. */
  readonly storey?: number;
  readonly placedBy: string;
  readonly placedAt: Timestamp;
};

export const furnitureSchema: DocumentSchema<FurnitureDocument> = {
  kind: { kind: "oneOf", values: furnitureKinds },
  at: groundPointSpec,
  rotation: { kind: "number", min: 0, max: 2 * Math.PI },
  storey: storeySpec,
  placedBy: { kind: "string", maxLength: limits.id },
  placedAt: { kind: "timestamp" },
};
