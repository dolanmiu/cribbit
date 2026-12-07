import { type GroundPoint, groundPointSpec } from "./ground";
import { limits } from "./limits";
import type { DocumentSchema, Timestamp } from "./schema";

/**
 * Something placed in the crib, under `cribs/{cribId}/furniture/{itemId}`. Each
 * piece is a document of its own, unlike walls: pieces stand alone, so two
 * players moving different pieces never touch the same document.
 */
export type FurnitureDocument = {
  /** Which catalog item it is. The catalog arrives with the shop. */
  readonly kind: string;
  readonly at: GroundPoint;
  /** Which way it faces, in radians from facing +z. */
  readonly rotation: number;
  readonly placedBy: string;
  readonly placedAt: Timestamp;
};

export const furnitureSchema: DocumentSchema<FurnitureDocument> = {
  kind: { kind: "string", maxLength: limits.name },
  at: groundPointSpec,
  rotation: { kind: "number", min: 0, max: 2 * Math.PI },
  placedBy: { kind: "string", maxLength: limits.id },
  placedAt: { kind: "timestamp" },
};
