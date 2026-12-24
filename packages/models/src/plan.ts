import type { GroundPoint } from "./ground";
import { limits } from "./limits";
import type { DocumentSchema, Timestamp } from "./schema";

/** The fittings that can be set into a wall. */
export const openingKinds = ["door", "window"] as const;

export type OpeningKind = (typeof openingKinds)[number];

/**
 * The colours a block of house can be painted, by name, so the shades
 * themselves can be tuned without touching what's stored. Blocks that touch
 * and share a paint are one house.
 */
export const paints = [
  "teal",
  "sunflower",
  "cream",
  "poppy",
  "bluebell",
  "apricot",
  "mint",
  "berry",
  "blush",
  "stone",
] as const;

export type Paint = (typeof paints)[number];

/**
 * What a block is built as: a house with a pitched roof, a round tower with a
 * pointed one, or, with battlements, a castle or the round keep of one.
 */
export const shapes = ["house", "tower", "castle", "keep"] as const;

export type Shape = (typeof shapes)[number];

/** How a block is stored: its shape and its paint, as in "tower teal". */
export type StoredBlock = `${Shape} ${Paint}`;

export type StoredWallNode = {
  readonly id: string;
  readonly at: GroundPoint;
};

export type StoredWall = {
  readonly id: string;
  readonly from: string;
  readonly to: string;
  readonly path: readonly GroundPoint[];
};

export type StoredOpening = {
  readonly id: string;
  readonly wall: string;
  readonly kind: OpeningKind;
  readonly offset: number;
};

/** The id of the one plan each crib has, until a crib has more than one lot or floor. */
export const mainPlanId = "main";

/**
 * Everything the household has built, under `cribs/{cribId}/plans/main`, as one
 * document, so every gesture is a transaction that reads the plan, applies the
 * change and writes it back whole.
 *
 * It holds only what people asked for: which plots of the sea have been made
 * land, which are paved, and which have a block built on them, how high, in
 * what shape and in what colour. The shore, walls, doors, windows, roofs and
 * arches are worked out from that by everyone who looks, so they are never
 * stored and can be improved without a migration.
 *
 * `nodes`, `walls` and `openings` are walls drawn by hand, from before building
 * was by the block. Nothing adds to them any more, but what was built stands
 * until someone takes it down.
 */
export type PlanDocument = {
  /**
   * The plots that are land; every other is sea. A plan from before there was
   * sea to build on has none stored, and is land all over.
   */
  readonly land: Readonly<Record<string, true>>;
  /** Each block, by its plot and storey, as `plot:storey` counting up from 0. */
  readonly blocks: Readonly<Record<string, StoredBlock>>;
  /** The paved plots: a path on land, and a pier or a bridge over the sea. */
  readonly paths: Readonly<Record<string, true>>;
  readonly nodes: Readonly<Record<string, StoredWallNode>>;
  readonly walls: Readonly<Record<string, StoredWall>>;
  readonly openings: Readonly<Record<string, StoredOpening>>;
  /** Numbers new pieces, so an id is never reused even after its piece is gone. */
  readonly nextId: number;
  readonly updatedBy: string;
  readonly updatedAt: Timestamp;
};

const maxPieces = 2000;

export const planSchema: DocumentSchema<PlanDocument> = {
  land: { kind: "map", maxSize: maxPieces },
  blocks: { kind: "map", maxSize: maxPieces },
  paths: { kind: "map", maxSize: maxPieces },
  nodes: { kind: "map", maxSize: maxPieces },
  walls: { kind: "map", maxSize: maxPieces },
  openings: { kind: "map", maxSize: maxPieces },
  nextId: { kind: "int", min: 1, max: 1_000_000_000 },
  updatedBy: { kind: "string", maxLength: limits.id },
  updatedAt: { kind: "timestamp" },
};
