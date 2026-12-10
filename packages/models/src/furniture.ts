import { type GroundPoint, groundPointSpec } from "./ground";
import { limits } from "./limits";
import type { DocumentSchema, Timestamp } from "./schema";

/**
 * Every piece the shop sells, by the id stored in `kind`. What each is and
 * does is the catalogue's business (`furnitureSpecs` in `@cribbit/crib`);
 * listing them here lets the rules refuse a piece nobody could draw.
 */
export const furnitureKinds = [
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
] as const;

export type FurnitureKind = (typeof furnitureKinds)[number];

/**
 * Something placed in the crib, under `cribs/{cribId}/furniture/{itemId}`. Each
 * piece is a document of its own, unlike walls: pieces stand alone, so two
 * players moving different pieces never touch the same document.
 */
export type FurnitureDocument = {
  /** Which piece from the shop's catalogue it is. */
  readonly kind: FurnitureKind;
  /** The middle of the ground it covers. */
  readonly at: GroundPoint;
  /**
   * Which way it faces, in radians from facing +z. The shop turns pieces a
   * quarter at a time, so each covers a square-cornered patch of ground.
   */
  readonly rotation: number;
  readonly placedBy: string;
  readonly placedAt: Timestamp;
};

export const furnitureSchema: DocumentSchema<FurnitureDocument> = {
  kind: { kind: "oneOf", values: furnitureKinds },
  at: groundPointSpec,
  rotation: { kind: "number", min: 0, max: 2 * Math.PI },
  placedBy: { kind: "string", maxLength: limits.id },
  placedAt: { kind: "timestamp" },
};
