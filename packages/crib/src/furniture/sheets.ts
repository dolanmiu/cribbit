import { type KeptElsewhere, limits, sheetSettings } from "@cribbit/models";

import type { StandingPiece } from "../firestore/furnitureStore";
import type { QueuedTask } from "../runningCrib";
import { furnitureSpecs } from "./catalogue";
import { copiesDue } from "./copiesDue";

/** A sheet of text a piece keeps, as the crib reads it: a note in a filing cabinet. */
export type Sheet = {
  readonly id: string;
  readonly furnitureId: string;
  readonly title: string;
  readonly text: string;
  /** Where it's really kept, if it's a copy of a page outside the crib. */
  readonly keptIn: KeptElsewhere | null;
  /** The critter whose agent wrote it last. */
  readonly critterId: string;
  /** When it was last written, or `null` until the write has landed. */
  readonly writtenAtMs: number | null;
};

/** A sheet as it's written, before the crib stamps when. */
export type NewSheet = Omit<Sheet, "writtenAtMs">;

/** The sheets in piece `furnitureId`, by title, so a drawer reads in the same order each time. */
export const sheetsIn = (furnitureId: string, sheets: readonly Sheet[]): Sheet[] => {
  return sheets
    .filter((sheet) => sheet.furnitureId === furnitureId)
    .sort((a, b) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
};

/** What's wrong with a sheet's words, or `null` if nothing is, in a sentence an agent can act on. */
export const sheetProblem = ({ title, text }: { title: string; text: string }): string | null => {
  if (title.trim().length === 0 || title.length > limits.title) {
    return `Give it a title of 1 to ${limits.title} characters.`;
  }

  return text.length > sheetSettings.textLength
    ? `A sheet holds at most ${sheetSettings.textLength} characters: split it in two.`
    : null;
};

/**
 * The task that asks a critter's agent to file a copy of the page at
 * `where`, such as a Notion page, in piece `pieceId`. It names the piece's
 * id and the tools to use, so any agent can take it from the title.
 */
export const fileCopyTitle = (pieceId: string, where: string): string => {
  return `${filingCopy(pieceId)}${where}, copying it here with the cribbit tools`;
};

/** How every task asking to file a copy in piece `pieceId` starts, whatever the page. */
const filingCopy = (pieceId: string): string => {
  return `File a copy in the filing cabinet (piece ${pieceId}) of `;
};

/** The task that asks a critter's agent to copy sheet `sheetId` again, the way it was copied. */
export const copySheetAgainTitle = (sheetId: string): string => {
  return `Copy the note ${sheetId} again from where it's kept, with the cribbit tools`;
};

/**
 * Whether `title` asks a critter's agent to copy a sheet into piece
 * `pieceId`, or copy `sheetId` again, so a card can tell it's in hand.
 */
export const asksToFile = (title: string, pieceId: string, sheetId?: string): boolean => {
  return sheetId === undefined
    ? title.startsWith(filingCopy(pieceId))
    : title === copySheetAgainTitle(sheetId);
};

/**
 * The copies `critterId`'s agent is due to make at `nowMs`: one task title
 * for each sheet kept elsewhere that it copies, in a piece standing in the
 * crib, whose time has come (see `copiesDue`).
 */
export const sheetsDue = (crib: {
  readonly furniture: readonly StandingPiece[];
  readonly sheets: readonly Sheet[];
  readonly tasks: readonly QueuedTask[];
  readonly critterId: string;
  readonly nowMs: number;
  readonly lastAsked: ReadonlyMap<string, number>;
}): { readonly key: string; readonly title: string }[] => {
  const standing = new Set(
    crib.furniture
      .filter(({ kind }) => furnitureSpecs[kind].keeps !== undefined)
      .map(({ id }) => id),
  );
  const copies = crib.sheets
    .filter(({ furnitureId }) => standing.has(furnitureId))
    .map(({ id, keptIn, writtenAtMs }) => ({
      key: `${id} sheet`,
      title: copySheetAgainTitle(id),
      keptIn,
      copiedAtMs: writtenAtMs,
    }));

  return copiesDue(copies, crib);
};
