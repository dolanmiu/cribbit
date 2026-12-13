import { type PetBasket, petBasketLines, plantRoomOf } from "@cribbit/crib";
import type { FurnitureKind } from "@cribbit/models";

const plural = (count: number, one: string, many = `${one}s`): string => {
  return `${count} ${count === 1 ? one : many}`;
};

/** Why the basket can't go through yet, a line for each reason. */
export const petHitchLines = (short: number): string[] => {
  return short > 0 ? [`That's ${plural(short, "acorn")} more than the crib has.`] : [];
};

/** What a basket brought home, and where to plant it. */
export const broughtHomeLine = (basket: PetBasket): string => {
  const count = petBasketLines(basket).reduce((sum, line) => sum + line.count, 0);

  return `Brought home ${count === 1 ? "a plant" : plural(count, "plant")}: plant ${count === 1 ? "it" : "them"} from an aquarium's card.`;
};

/** A word for a crib with nowhere to plant what it buys, or none when it has somewhere. */
export const nowhereToPlant = (kinds: readonly FurnitureKind[]): string | null => {
  return kinds.some((kind) => plantRoomOf(kind) > 0)
    ? null
    : "Nowhere to plant these yet: put an aquarium in the crib from Buy mode's Tanks aisle.";
};
