import {
  type PetCoat,
  type PetFoodKind,
  petFoodKinds,
  type PetSpecies,
  petSupplyFor,
  type PetToyKind,
  petToyKinds,
} from "@punktown/models";

import { hashOf } from "../hashOf";
import { type PetStock, stockOf } from "./petSupplies";

/** A cat or dog as stored: who it is, and when it came home and last ate. */
export type StoredPet = {
  readonly id: string;
  readonly name: string;
  readonly species: PetSpecies;
  readonly coat: PetCoat;
  readonly adoptedAt: number;
  readonly fedAt: number;
  /** What it last ate, or `null` until it first eats at home. */
  readonly ate: PetFoodKind | null;
};

/** What each pet is called, alone and with its coat: "a cat", "Ginger cat". */
export const petSpeciesNames: Readonly<Record<PetSpecies, string>> = { cat: "cat", dog: "dog" };

/** How each coat is named in the shop and on a pet's card. */
export const petCoatNames: Readonly<Record<PetCoat, string>> = {
  ginger: "Ginger",
  tabby: "Grey tabby",
  black: "Black",
  calico: "Calico",
  golden: "Golden",
  chocolate: "Chocolate",
  spotty: "Spotty",
  shiba: "Fox-red",
};

/** "Ginger cat", "Spotty dog": a pet's coat and kind, as its card says it. */
export const petKindName = (pet: Pick<StoredPet, "species" | "coat">): string => {
  return `${petCoatNames[pet.coat]} ${petSpeciesNames[pet.species]}`;
};

/** The most pets a crib keeps, so the meadow never fills with them. */
export const mostPets = 6;

/** Names the shop suggests for a new pet, the first nobody in the crib has yet. */
const suggestedNames: Readonly<Record<PetSpecies, readonly string[]>> = {
  cat: ["Mochi", "Pepper", "Miso", "Clementine", "Biscuit", "Sesame", "Pumpkin", "Tofu"],
  dog: ["Bean", "Waffles", "Pickle", "Juniper", "Scout", "Noodle", "Maple", "Truffle"],
};

/**
 * A name for a new `species` nobody in the crib has: the first of the shop's
 * suggestions left, or one numbered after the last when they've all gone.
 */
export const suggestedPetName = (
  pets: readonly Pick<StoredPet, "name">[],
  species: PetSpecies,
): string => {
  const taken = new Set(pets.map(({ name }) => name));
  const names = suggestedNames[species];

  return names.find((name) => !taken.has(name)) ?? `${names[0]} ${pets.length + 1}`;
};

/** The foods a `species` eats, in the shop's order. */
export const foodsFor = (species: PetSpecies): readonly PetFoodKind[] => {
  return petFoodKinds.filter((kind) => petSupplyFor[kind] === species);
};

/** The toys a `species` plays with, in the shop's order. */
export const toysFor = (species: PetSpecies): readonly PetToyKind[] => {
  return petToyKinds.filter((kind) => petSupplyFor[kind] === species);
};

/** The toys the crib has for `species`. */
export const toysOwned = (stock: PetStock, species: PetSpecies): readonly PetToyKind[] => {
  return toysFor(species).filter((kind) => stockOf(stock, kind) > 0);
};

/** How many meals the crib has in for `species`. */
export const mealsFor = (stock: PetStock, species: PetSpecies): number => {
  return foodsFor(species).reduce((meals, kind) => meals + stockOf(stock, kind), 0);
};

/**
 * What `pet` eats next of what the crib has for it at `minute`, or `null`
 * with nothing in for it. It's chosen by a hash of the pet and the minute,
 * so every runner picks the same, and a pet eats a bit of everything in.
 */
export const mealFor = (pet: StoredPet, stock: PetStock, minute: number): PetFoodKind | null => {
  const inStock = foodsFor(pet.species).filter((kind) => stockOf(stock, kind) > 0);

  return inStock.length === 0 ? null : inStock[hashOf(`${pet.id}:${minute}`) % inStock.length];
};
