import { type KeptElsewhere, keptElsewhereSpec } from "./board";
import { limits } from "./limits";
import type { DocumentSchema, Timestamp } from "./schema";

/**
 * How big the crib's sheets get. An agent reads a sheet whole, so one holds
 * a page or so, and a piece holds as many as a drawer would.
 */
export const sheetSettings = {
  /** The most sheets on one piece. */
  mostPerPiece: 50,
  /** The longest sheet, about a long page of text. */
  textLength: 20_000,
} as const;

/**
 * A sheet of text a piece of furniture keeps, under
 * `cribs/{cribId}/sheets/{sheetId}`: a note in a filing cabinet, or a
 * whiteboard's diagram, written in Mermaid. Agents write them through the
 * crib's tools, as the person running them; players read them in the meadow.
 *
 * A sheet can be a copy of a page kept elsewhere, such as in Notion, which a
 * critter's agent copies here with its own tools, as a board is copied.
 */
export type SheetDocument = {
  /** The piece it's in. */
  readonly furnitureId: string;
  /** What it's called, in a line. */
  readonly title: string;
  /** What it says. */
  readonly text: string;
  /** Where it's really kept, if it's a copy of a page outside the crib; `null` when it's kept here. */
  readonly keptIn: KeptElsewhere | null;
  /** The critter whose agent wrote it last. */
  readonly critterId: string;
  readonly writtenBy: string;
  readonly writtenAt: Timestamp;
};

export const sheetSchema: DocumentSchema<SheetDocument> = {
  furnitureId: { kind: "string", maxLength: limits.id },
  title: { kind: "string", maxLength: limits.title },
  text: { kind: "string", maxLength: sheetSettings.textLength },
  keptIn: keptElsewhereSpec,
  critterId: { kind: "string", maxLength: limits.id },
  writtenBy: { kind: "string", maxLength: limits.id },
  writtenAt: { kind: "timestamp" },
};
