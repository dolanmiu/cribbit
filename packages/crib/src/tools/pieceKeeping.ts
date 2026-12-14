import type { FurnishingsStore } from "../firestore";
import { type FurnitureKeeps, furnitureSpecs } from "../furniture/catalogue";

type Store = Pick<FurnishingsStore, "read">;

/**
 * Hears the piece a crib tool settles on, such as the kanban board it reads
 * or the calendar it shows something on, so the runner can send the critter
 * there while its agent works at it. Tools that fail visit nothing.
 */
export type VisitPiece = (furnitureId: string) => void;

/** How the crib's tools say which piece they work at. */
export type PieceVisits = { readonly visit?: VisitPiece };

/** The ids of the pieces standing in crib `cribId` that keep `keeps`, such as every filing cabinet. */
export const piecesKeeping = async (
  store: Store,
  cribId: string,
  keeps: FurnitureKeeps,
): Promise<string[]> => {
  const { furniture } = await store.read(cribId);

  return furniture.filter(({ kind }) => furnitureSpecs[kind].keeps === keeps).map(({ id }) => id);
};

/** `found`, after telling `visit` of it, if it's a piece rather than why there's none. */
export const visited = <Found extends string | { error: string }>(
  found: Found,
  visit: PieceVisits["visit"],
): Found => {
  if (typeof found === "string") {
    visit?.(found);
  }

  return found;
};

/**
 * The piece keeping `keeps` that an agent names, or the crib's only one when
 * it names none, or why there's none to choose, in a sentence it can act on.
 */
export const pieceKeeping = async (
  store: Store,
  cribId: string,
  keeps: FurnitureKeeps,
  furnitureId: string | undefined,
  name: string,
): Promise<string | { error: string }> => {
  const standing = await piecesKeeping(store, cribId, keeps);
  const chosen = furnitureId ?? (standing.length === 1 ? standing[0] : undefined);

  if (chosen !== undefined && standing.includes(chosen)) {
    return chosen;
  }

  return {
    error:
      standing.length === 0
        ? `No ${name} stands in the crib: the household buys one in the meadow, in Buy mode.`
        : `Name which ${name} with furniture_id: ${standing.join(", ")}.`,
  };
};
