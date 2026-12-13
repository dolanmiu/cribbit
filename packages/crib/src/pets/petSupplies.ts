import {
  mostOfOneSupply,
  type PetSupplyKind,
  petSupplyKinds,
  petSupplyPrices,
} from "@cribbit/models";

/**
 * The pet shop's aisles, which group what it sells as a shop does. There's
 * one for now, of plants for the aquariums; the cats' and dogs' things will
 * have aisles of their own when they come.
 */
export type PetAisle = "aquatic-plants";

export const petAisles: readonly { readonly aisle: PetAisle; readonly label: string }[] = [
  { aisle: "aquatic-plants", label: "Aquatic plants" },
];

/**
 * Where in a tank a plant grows, as someone planting a tank arranges it: the
 * tall ones along the back, the bushy ones in the middle, the low ones at the
 * front, and a lily floating on top. Each tank lays out its own spots for each.
 */
export type PlantPlace = "back" | "middle" | "front" | "surface";

/** One thing as the pet shop sells it. */
export type PetSupplySpec = {
  readonly name: string;
  readonly aisle: PetAisle;
  /** How it comes, as the shop's label says: "a bunch", "on driftwood". */
  readonly pack: string;
  /** Where it grows in a tank. */
  readonly grows: PlantPlace;
};

const plant = (name: string, pack: string, grows: PlantPlace): PetSupplySpec => {
  return { name, aisle: "aquatic-plants", pack, grows };
};

/**
 * Everything the pet shop sells, as every player reads it: the shop shows
 * it, the crib keeps what's bought until it's planted, and a tank grows it
 * where it belongs.
 */
export const petSupplySpecs: Readonly<Record<PetSupplyKind, PetSupplySpec>> = {
  eelgrass: plant("Eelgrass", "a bunch", "back"),
  hornwort: plant("Hornwort", "a sprig", "back"),
  "red-ludwigia": plant("Red ludwigia", "a few stems", "back"),
  "amazon-sword": plant("Amazon sword", "in a pot", "middle"),
  "java-fern": plant("Java fern", "on driftwood", "middle"),
  "moss-ball": plant("Moss ball", "a round one", "front"),
  "water-lily": plant("Water lily", "a pad and a bud", "surface"),
};

/**
 * How many of each supply the crib has bought and not used yet. One it has
 * never had is left out, which counts as none.
 */
export type PetStock = Readonly<Partial<Record<PetSupplyKind, number>>>;

/** A crib that has never been to the pet shop. */
export const emptyStock: PetStock = {};

/** How many of `kind` the crib has. */
export const stockOf = (stock: PetStock, kind: PetSupplyKind): number => {
  return stock[kind] ?? 0;
};

/** How many of each supply someone is buying. */
export type PetBasket = PetStock;

/** What a basket costs in acorns. */
export const petBasketCost = (basket: PetBasket): number => {
  return petSupplyKinds.reduce(
    (cost, kind) => cost + stockOf(basket, kind) * petSupplyPrices[kind],
    0,
  );
};

/** What a basket holds, a supply at a time, in the shop's order. */
export const petBasketLines = (
  basket: PetBasket,
): readonly { readonly kind: PetSupplyKind; readonly count: number }[] => {
  return petSupplyKinds.flatMap((kind) => {
    const count = stockOf(basket, kind);

    return count > 0 ? [{ kind, count }] : [];
  });
};

/** The most of one supply a basket can add, so the crib's count stays within its bound. */
export const mostToBuy = (stock: PetStock, kind: PetSupplyKind): number => {
  return Math.max(0, mostOfOneSupply - stockOf(stock, kind));
};
