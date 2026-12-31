import { limits } from "./limits";
import type { PetSpecies } from "./pet";
import type { DocumentSchema, Timestamp } from "./schema";

/**
 * The plants the pet shop sells to grow in an aquarium, by the id the crib
 * keeps them under. What each looks like and where it grows is the crib's
 * business (`petSupplySpecs` in `@punktown/crib`); listing them here lets the
 * rules charge for them and count them in and out of a tank.
 */
export const aquaticPlantKinds = [
  "eelgrass",
  "hornwort",
  "red-ludwigia",
  "amazon-sword",
  "java-fern",
  "moss-ball",
  "water-lily",
] as const;

export type AquaticPlantKind = (typeof aquaticPlantKinds)[number];

/**
 * What the crib's cats and dogs eat, a meal at a time: three for cats, then
 * three for dogs. A pet eats on its own from what the crib has for it.
 */
export const petFoodKinds = [
  "tuna-tin",
  "chicken-pouch",
  "cat-biscuits",
  "beef-tin",
  "dog-kibble",
  "lamb-stew",
] as const;

export type PetFoodKind = (typeof petFoodKinds)[number];

/**
 * What the crib's cats and dogs play with: three for cats, then three for
 * dogs. A toy is never used up; a pet plays with any the crib has for it.
 */
export const petToyKinds = [
  "yarn-ball",
  "feather-wand",
  "toy-mouse",
  "tennis-ball",
  "rope-toy",
  "squeaky-bone",
] as const;

export type PetToyKind = (typeof petToyKinds)[number];

/** Everything the pet shop sells: plants for the aquariums, and food and toys for its pets. */
export const petSupplyKinds = [...aquaticPlantKinds, ...petFoodKinds, ...petToyKinds] as const;

export type PetSupplyKind = (typeof petSupplyKinds)[number];

/**
 * What each pet supply costs in acorns. A plant costs a few, against a tank's
 * tens, so greening a tank is a treat a task or two pays for.
 */
export const petSupplyPrices: Readonly<Record<PetSupplyKind, number>> = {
  eelgrass: 4,
  hornwort: 3,
  "red-ludwigia": 5,
  "amazon-sword": 6,
  "java-fern": 5,
  "moss-ball": 2,
  "water-lily": 8,
  "tuna-tin": 2,
  "chicken-pouch": 2,
  "cat-biscuits": 1,
  "beef-tin": 2,
  "dog-kibble": 1,
  "lamb-stew": 3,
  "yarn-ball": 3,
  "feather-wand": 4,
  "toy-mouse": 3,
  "tennis-ball": 3,
  "rope-toy": 4,
  "squeaky-bone": 5,
};

/**
 * Which pet each food and toy is for, so the rules feed a cat only cat food
 * and a dog plays only with a dog's toys.
 */
export const petSupplyFor: Readonly<Record<PetFoodKind | PetToyKind, PetSpecies>> = {
  "tuna-tin": "cat",
  "chicken-pouch": "cat",
  "cat-biscuits": "cat",
  "beef-tin": "dog",
  "dog-kibble": "dog",
  "lamb-stew": "dog",
  "yarn-ball": "cat",
  "feather-wand": "cat",
  "toy-mouse": "cat",
  "tennis-ball": "dog",
  "rope-toy": "dog",
  "squeaky-bone": "dog",
};

/** Whether `kind` is pet food. */
export const isPetFood = (kind: string): kind is PetFoodKind => {
  return (petFoodKinds as readonly string[]).includes(kind);
};

/** Whether `kind` is something the pet shop sells. */
export const isPetSupply = (kind: string): kind is PetSupplyKind => {
  return (petSupplyKinds as readonly string[]).includes(kind);
};

/** How many of one supply a crib can keep, which is only a bound on the stored number. */
export const mostOfOneSupply = 999;

/** The id of the one supplies document each crib has. */
export const petSuppliesId = "main";

/**
 * What last changed the crib's supplies: some bought, a plant planted in a
 * tank, plants taken out of one (or out of a tank put away), or a meal a pet
 * ate.
 */
export const petSupplyChangeKinds = ["bought", "planted", "unplanted", "eaten"] as const;

export type PetSupplyChangeKind = (typeof petSupplyChangeKinds)[number];

/**
 * What the crib has from the pet shop and hasn't used yet, under
 * `cribs/{cribId}/petSupplies/main`, as a count of every supply. It's one
 * document, unlike the larder's one a grocery, so a whole basket is paid for
 * in one write: the rules work out what it cost from how much more of each
 * there is. Every write moves every count on the server, by none for most, so
 * two players shopping at once both get what they paid for.
 *
 * `stock` holds a count under every supply's name, but is stored as a map
 * the rules check count by count as each change needs (every count for a
 * basket, only the one that moves for a meal), since checking all of them on
 * every write would cost more than a write's rules may spend.
 */
export type PetSuppliesDocument = {
  readonly stock: Readonly<Record<string, number>>;
  readonly change: {
    readonly kind: PetSupplyChangeKind;
    /** Who bought them, the tank they went into or came out of, or the pet that ate. */
    readonly id: string;
  };
  readonly changedBy: string;
  readonly changedAt: Timestamp;
};

export const petSuppliesSchema: DocumentSchema<PetSuppliesDocument> = {
  stock: { kind: "map", maxSize: petSupplyKinds.length },
  change: {
    kind: "shape",
    fields: {
      kind: { kind: "oneOf", values: petSupplyChangeKinds },
      id: { kind: "string", maxLength: limits.id },
    },
  },
  changedBy: { kind: "string", maxLength: limits.id },
  changedAt: { kind: "timestamp" },
};
