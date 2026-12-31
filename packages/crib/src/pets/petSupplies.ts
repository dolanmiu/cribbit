import {
  type AquaticPlantKind,
  mostOfOneSupply,
  type PetSupplyKind,
  petSupplyKinds,
  petSupplyPrices,
} from "@punktown/models";

/**
 * The pet shop's aisles, which group what it sells as a shop does: the cats
 * and dogs to adopt, their food and toys, and plants for the aquariums.
 */
export type PetAisle = "cats-and-dogs" | "pet-food" | "pet-toys" | "aquatic-plants";

export const petAisles: readonly { readonly aisle: PetAisle; readonly label: string }[] = [
  { aisle: "cats-and-dogs", label: "Cats & dogs" },
  { aisle: "pet-food", label: "Pet food" },
  { aisle: "pet-toys", label: "Toys" },
  { aisle: "aquatic-plants", label: "Aquatic plants" },
];

/** The aisles of things to buy by the basket, which is all but the pets to adopt. */
export type SupplyAisle = Exclude<PetAisle, "cats-and-dogs">;

/**
 * Where in a tank a plant grows, as someone planting a tank arranges it: the
 * tall ones along the back, the bushy ones in the middle, the low ones at the
 * front, and a lily floating on top. Each tank lays out its own spots for each.
 */
export type PlantPlace = "back" | "middle" | "front" | "surface";

/** One thing as the pet shop sells it. */
export type PetSupplySpec = {
  readonly name: string;
  readonly aisle: SupplyAisle;
  /** How it comes, as the shop's label says: "a bunch", "a tin". */
  readonly pack: string;
};

/**
 * Everything the pet shop sells by the basket, as every player reads it:
 * the shop shows it, and the crib keeps what's bought until a tank has it
 * planted or a pet eats it. Toys it keeps for good.
 */
export const petSupplySpecs: Readonly<Record<PetSupplyKind, PetSupplySpec>> = {
  eelgrass: { name: "Eelgrass", aisle: "aquatic-plants", pack: "a bunch" },
  hornwort: { name: "Hornwort", aisle: "aquatic-plants", pack: "a sprig" },
  "red-ludwigia": { name: "Red ludwigia", aisle: "aquatic-plants", pack: "a few stems" },
  "amazon-sword": { name: "Amazon sword", aisle: "aquatic-plants", pack: "in a pot" },
  "java-fern": { name: "Java fern", aisle: "aquatic-plants", pack: "on driftwood" },
  "moss-ball": { name: "Moss ball", aisle: "aquatic-plants", pack: "a round one" },
  "water-lily": { name: "Water lily", aisle: "aquatic-plants", pack: "a pad and a bud" },
  "tuna-tin": { name: "Tuna", aisle: "pet-food", pack: "a tin, for a cat" },
  "chicken-pouch": { name: "Chicken in jelly", aisle: "pet-food", pack: "a pouch, for a cat" },
  "cat-biscuits": { name: "Cat biscuits", aisle: "pet-food", pack: "a scoop, for a cat" },
  "beef-tin": { name: "Beef chunks", aisle: "pet-food", pack: "a tin, for a dog" },
  "dog-kibble": { name: "Dog kibble", aisle: "pet-food", pack: "a scoop, for a dog" },
  "lamb-stew": { name: "Lamb & rice", aisle: "pet-food", pack: "a tray, for a dog" },
  "yarn-ball": { name: "Ball of yarn", aisle: "pet-toys", pack: "for a cat" },
  "feather-wand": { name: "Feather wand", aisle: "pet-toys", pack: "for a cat" },
  "toy-mouse": { name: "Toy mouse", aisle: "pet-toys", pack: "for a cat" },
  "tennis-ball": { name: "Tennis ball", aisle: "pet-toys", pack: "for a dog" },
  "rope-toy": { name: "Rope tug", aisle: "pet-toys", pack: "for a dog" },
  "squeaky-bone": { name: "Squeaky bone", aisle: "pet-toys", pack: "for a dog" },
};

/** Where each plant grows in a tank. */
export const plantGrows: Readonly<Record<AquaticPlantKind, PlantPlace>> = {
  eelgrass: "back",
  hornwort: "back",
  "red-ludwigia": "back",
  "amazon-sword": "middle",
  "java-fern": "middle",
  "moss-ball": "front",
  "water-lily": "surface",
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
