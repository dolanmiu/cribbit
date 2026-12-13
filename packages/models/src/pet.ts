import { limits } from "./limits";
import { type PetFoodKind, petFoodKinds } from "./petSupply";
import type { DocumentSchema, Timestamp } from "./schema";

/** The pets a crib can adopt from the pet shop. */
export const petSpecies = ["cat", "dog"] as const;

export type PetSpecies = (typeof petSpecies)[number];

/**
 * The coats each pet comes in, by the id stored in `coat`. How each looks is
 * the meadow's business; listing them here lets the rules refuse a dog in a
 * cat's coat.
 */
export const petCoats = {
  cat: ["ginger", "tabby", "black", "calico"],
  dog: ["golden", "chocolate", "spotty", "shiba"],
} as const satisfies Readonly<Record<PetSpecies, readonly string[]>>;

export const petCoatKinds = [...petCoats.cat, ...petCoats.dog] as const;

export type PetCoat = (typeof petCoatKinds)[number];

/**
 * What adopting each pet costs in acorns: about a big tank's worth, since a
 * pet comes home for good. Nobody gives one back.
 */
export const petPrices: Readonly<Record<PetSpecies, number>> = { cat: 40, dog: 50 };

/**
 * A cat or dog the crib has adopted, under `cribs/{cribId}/pets/{petId}`.
 * Nobody tells it what to do: every player works out where it goes and what
 * it does from the meadow's clock, and how hungry it is from when it last
 * ate, as a tank's upkeep is, so nothing is written as it goes about its
 * day. It eats on its own, a meal at a time from what the crib has for it,
 * as a runner writes; anyone in the crib may rename it.
 */
export type PetDocument = {
  readonly name: string;
  readonly species: PetSpecies;
  readonly coat: PetCoat;
  /** The meadow minute it came home. */
  readonly adoptedAt: number;
  /** The meadow minute it last ate; it comes home fed. */
  readonly fedAt: number;
  /** What it last ate, or `null` until it first eats at home. */
  readonly ate: PetFoodKind | null;
  readonly adoptedBy: string;
  readonly changedBy: string;
  readonly changedAt: Timestamp;
};

export const petSchema: DocumentSchema<PetDocument> = {
  name: { kind: "string", maxLength: limits.name },
  species: { kind: "oneOf", values: petSpecies },
  coat: { kind: "oneOf", values: petCoatKinds },
  adoptedAt: { kind: "int", min: 0, max: limits.minute },
  fedAt: { kind: "int", min: 0, max: limits.minute },
  ate: { kind: "oneOf", values: petFoodKinds, nullable: true },
  adoptedBy: { kind: "string", maxLength: limits.id },
  changedBy: { kind: "string", maxLength: limits.id },
  changedAt: { kind: "timestamp" },
};
