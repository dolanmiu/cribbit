import {
  type FurnitureKind,
  type GroceryKind,
  groceryKinds,
  groceryPrices,
  mostOfOneGrocery,
} from "@punktown/models";

import { furnitureSpecs } from "../furniture/catalogue";
import { grocerySpecs, type Keeping } from "./groceries";

/**
 * How much of each grocery a crib has. A grocery it has never had is left
 * out, which counts as none.
 */
export type Larder = Readonly<Partial<Record<GroceryKind, number>>>;

/** A crib that has never ordered anything. */
export const emptyLarder: Larder = {};

/** How many of `kind` the larder holds. */
export const countOf = (larder: Larder, kind: GroceryKind): number => {
  return larder[kind] ?? 0;
};

const keepings: readonly Keeping[] = ["chilled", "frozen", "dry"];

/** How much there is of each way of keeping food, from nothing of each. */
const byKeeping = (count: (keeping: Keeping) => number): Readonly<Record<Keeping, number>> => {
  return Object.fromEntries(keepings.map((keeping) => [keeping, count(keeping)])) as Record<
    Keeping,
    number
  >;
};

/**
 * How much food the pieces standing in a crib have room for, kept each way:
 * a fridge's shelves for what's kept cold, a freezer's for what's frozen and
 * a pantry's for what's dry. A crib with no fridge has no room for milk.
 */
export const larderRoom = (kinds: readonly FurnitureKind[]): Readonly<Record<Keeping, number>> => {
  return byKeeping((keeping) =>
    kinds.reduce((room, kind) => {
      const { holds } = furnitureSpecs[kind];

      return holds?.keeping === keeping ? room + holds.room : room;
    }, 0),
  );
};

/** How much of the crib's food is kept each way. */
export const larderKept = (larder: Larder): Readonly<Record<Keeping, number>> => {
  return byKeeping((keeping) =>
    groceryKinds.reduce(
      (kept, kind) =>
        grocerySpecs[kind].keeping === keeping ? kept + countOf(larder, kind) : kept,
      0,
    ),
  );
};

/** How many of each grocery someone is ordering. */
export type Basket = Readonly<Partial<Record<GroceryKind, number>>>;

/** What a basket costs in acorns. */
export const basketCost = (basket: Basket): number => {
  return groceryKinds.reduce((cost, kind) => cost + (basket[kind] ?? 0) * groceryPrices[kind], 0);
};

/** What a basket holds, a grocery at a time, in the shop's order. */
export const basketLines = (
  basket: Basket,
): readonly { readonly kind: GroceryKind; readonly count: number }[] => {
  return groceryKinds.flatMap((kind) => {
    const count = basket[kind] ?? 0;

    return count > 0 ? [{ kind, count }] : [];
  });
};

/**
 * Why a basket can't be delivered as it stands: the acorns it costs beyond
 * what the crib has, and each way of keeping food it brings more of than the
 * crib has room for, by how much, so the shop can say what to put back.
 */
export type OrderHitches = {
  readonly short: number;
  readonly overfull: readonly { readonly keeping: Keeping; readonly over: number }[];
};

export const orderHitches = (
  basket: Basket,
  larder: Larder,
  kinds: readonly FurnitureKind[],
  acorns: number,
): OrderHitches => {
  const room = larderRoom(kinds);
  const kept = larderKept(larder);
  const adding = larderKept(basket);

  return {
    short: Math.max(0, basketCost(basket) - acorns),
    overfull: keepings.flatMap((keeping) => {
      const over = kept[keeping] + adding[keeping] - room[keeping];

      return adding[keeping] > 0 && over > 0 ? [{ keeping, over }] : [];
    }),
  };
};

/** Whether a basket has anything in it, room for it all and the acorns to pay. */
export const canDeliver = (hitches: OrderHitches, basket: Basket): boolean => {
  return basketLines(basket).length > 0 && hitches.short === 0 && hitches.overfull.length === 0;
};

/** The most of one grocery a basket can add, so the larder's count stays within its bound. */
export const mostToAdd = (larder: Larder, kind: GroceryKind): number => {
  return Math.max(0, mostOfOneGrocery - countOf(larder, kind));
};

/** Some of a grocery, as it sits on a shelf. */
export type Kept = { readonly kind: GroceryKind; readonly count: number };

/**
 * Where the crib's groceries are kept, piece by piece: each grocery goes in
 * the first piece that keeps it its way (in the crib's order) with room
 * left, spilling into the next, so two fridges never show the same milk.
 * Food with more of it than the pieces have room for, as when a fridge was
 * put away, crowds into the last; food with no piece to keep it isn't
 * anywhere to be seen.
 */
export const larderByPiece = (
  pieces: readonly { readonly id: string; readonly kind: FurnitureKind }[],
  larder: Larder,
): ReadonlyMap<string, readonly Kept[]> => {
  const shelves = new Map<string, Kept[]>();

  for (const keeping of keepings) {
    const keepers = pieces.flatMap(({ id, kind }) => {
      const { holds } = furnitureSpecs[kind];

      return holds?.keeping === keeping ? [{ id, room: holds.room }] : [];
    });
    let at = 0;
    let used = 0;

    for (const { id } of keepers) {
      shelves.set(id, []);
    }

    for (const kind of groceryKinds) {
      let left = grocerySpecs[kind].keeping === keeping ? countOf(larder, kind) : 0;

      while (left > 0 && keepers.length > 0) {
        const keeper = keepers[at];
        const isLast = at === keepers.length - 1;
        const count = isLast ? left : Math.min(left, keeper.room - used);

        if (count > 0) {
          shelves.get(keeper.id)?.push({ kind, count });
        }

        left -= count;
        used += count;

        if (!isLast && used >= keeper.room) {
          at += 1;
          used = 0;
        }
      }
    }
  }

  return shelves;
};
