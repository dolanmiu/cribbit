import { type FurnitureKeeps, furnitureSpecs } from "@cribbit/crib";
import type { FurnishingsStore } from "@cribbit/crib/firestore";

type Store = Pick<FurnishingsStore, "read">;

/** The ids of the pieces standing in crib `cribId` that keep `keeps`, such as every filing cabinet. */
export const piecesKeeping = async (
  store: Store,
  cribId: string,
  keeps: FurnitureKeeps,
): Promise<string[]> => {
  const { furniture } = await store.read(cribId);

  return furniture.filter(({ kind }) => furnitureSpecs[kind].keeps === keeps).map(({ id }) => id);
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
