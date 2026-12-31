import { furnitureSpecs, hasFound, type Tallies, treasureProgress } from "@punktown/crib";
import { type FurnitureKind, furniturePrices, isTreasure } from "@punktown/models";

import { milestoneOf } from "../../furniture/treasureWords";

/**
 * What a piece's tile says under its name: what it costs and how many more
 * acorns that is than the crib holds, or for a treasure, whether the crib has
 * found it, has it out already, or how far it has got towards finding it.
 */
export type ShelfTag =
  | { readonly kind: "price"; readonly price: number; readonly short: number }
  | { readonly kind: "found" }
  | { readonly kind: "out" }
  | {
      readonly kind: "hidden";
      readonly counted: number;
      readonly reach: number;
      /** What turns it up, in words. */
      readonly milestone: string;
    };

/** What the shelf knows of the crib: its acorns, its tallies, and the pieces it has out. */
export type Shelf = {
  readonly acorns: number;
  readonly tallies: Tallies;
  readonly out: readonly FurnitureKind[];
};

export const shelfTagOf = (kind: FurnitureKind, { acorns, tallies, out }: Shelf): ShelfTag => {
  if (!isTreasure(kind)) {
    const price = furniturePrices[kind];

    return { kind: "price", price, short: Math.max(0, price - acorns) };
  }

  if (!hasFound(tallies, kind)) {
    return { kind: "hidden", ...treasureProgress(tallies, kind), milestone: milestoneOf(kind) };
  }

  return out.includes(kind) ? { kind: "out" } : { kind: "found" };
};

/** A tile's name for assistive tech, with what its tag shows. */
export const shelfLabelOf = (kind: FurnitureKind, tag: ShelfTag): string => {
  const { name } = furnitureSpecs[kind];

  switch (tag.kind) {
    case "price":
      return `${name}, ${tag.price} acorns${tag.short > 0 ? `, ${tag.short} more than the crib has` : ""}`;
    case "found":
      return `${name}, found, free to put out`;
    case "out":
      return `${name}, already out in the crib`;
    case "hidden":
      return `${name}, not found yet: ${tag.counted} of ${tag.milestone}`;
  }
};

/** A tile's tooltip: what the piece is for, and for a treasure, what turns it up. */
export const shelfTipOf = (kind: FurnitureKind): string => {
  const { blurb } = furnitureSpecs[kind];

  return isTreasure(kind) ? `${blurb}. Turns up with ${milestoneOf(kind)}.` : blurb;
};
