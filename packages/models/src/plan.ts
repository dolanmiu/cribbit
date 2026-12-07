import type { GroundPoint } from "./ground";
import { limits } from "./limits";
import type { DocumentSchema, Timestamp } from "./schema";

/** The fittings that can be set into a wall. */
export const openingKinds = ["door", "window"] as const;

export type OpeningKind = (typeof openingKinds)[number];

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
 * document rather than a document per wall.
 *
 * Walls form a graph: drawing one can split the walls it crosses and merge
 * others, and fittings and joints point at walls by id. Kept in one document,
 * every gesture is a transaction that reads the plan, applies the change and
 * writes it back whole, so two players building at once never leave a wall
 * pointing at a joint the other just removed. A crib's walls fit comfortably
 * within a document's size limit.
 */
export type PlanDocument = {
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
  nodes: { kind: "map", maxSize: maxPieces },
  walls: { kind: "map", maxSize: maxPieces },
  openings: { kind: "map", maxSize: maxPieces },
  nextId: { kind: "int", min: 1, max: 1_000_000_000 },
  updatedBy: { kind: "string", maxLength: limits.id },
  updatedAt: { kind: "timestamp" },
};
