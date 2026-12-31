import type { ToolErrands } from "../agents/errands";
import type { FurnishingsStore } from "../firestore";
import { type FurnitureKeeps, furnitureSpecs } from "../furniture/catalogue";

type Store = Pick<FurnishingsStore, "read">;

/**
 * How the crib's tools send the critter to where each is used, such as the
 * kanban board one reads, before it's used: it settles once the critter is
 * there, and fails if it can't get there. Left out where no critter does the
 * asking, as for an agent someone runs themselves with `punktown mcp`.
 */
export type CritterGoes = { readonly goTo?: ToolErrands["goTo"] };

/** The ids of the pieces standing in crib `cribId` that keep `keeps`, such as every filing cabinet. */
export const piecesKeeping = async (
  store: Store,
  cribId: string,
  keeps: FurnitureKeeps,
): Promise<string[]> => {
  const { furniture } = await store.read(cribId);

  return furniture.filter(({ kind }) => furnitureSpecs[kind].keeps === keeps).map(({ id }) => id);
};

/** `found`, once the critter has gone to it, if it's a piece rather than why there's none. */
export const wentTo = async <Found extends string | { error: string }>(
  found: Found,
  goTo: CritterGoes["goTo"],
): Promise<Found> => {
  if (typeof found === "string") {
    await goTo?.({ furnitureId: found });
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
        ? `No ${name} stands in the town: the household buys one in the meadow, in Buy mode.`
        : `Name which ${name} with furniture_id: ${standing.join(", ")}.`,
  };
};
