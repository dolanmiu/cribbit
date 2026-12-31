import type { PetSpecies } from "@punktown/models";

import { hashOf } from "../hashOf";
import type { StoredPet } from "./pets";

/** What a pet needs: feeding, and a game. Critters need much more. */
export type PetNeed = "fed" | "play";

/** The order a pet's needs are shown in. */
export const petNeeds: readonly PetNeed[] = ["fed", "play"];

/** A pet's needs, each from 100 just seen to down to 0 long neglected. */
export type PetLevels = Readonly<Record<PetNeed, number>>;

/**
 * Points each need loses an hour, by kind: slower than a critter's, since a
 * pet asks little. A dog gets hungry sooner than a cat, and a cat bored sooner.
 */
const drainPerHour: Readonly<Record<PetSpecies, PetLevels>> = {
  cat: { fed: 4, play: 3 },
  dog: { fed: 5, play: 2.5 },
};

/** How hungry a pet gets before it goes to eat, if the crib has food in for it. */
export const eatsBelow = 50;

/** How long a pet takes over a meal, in meadow minutes. */
export const petMealMinutes = 10;

/** How long a pet plays with a toy at a time, in meadow minutes. */
export const playMinutes = 20;

/**
 * How often a pet plays with its toys, in meadow minutes: every four hours
 * with one toy, sooner with more, and never more than once an hour.
 */
export const playEvery = (toys: number): number => {
  return Math.max(60, Math.round(240 / Math.max(1, toys)));
};

/** Where in each round of play `pet` is at `minute`: minutes since its last game began. */
export const intoPlay = (pet: StoredPet, toys: number, minute: number): number => {
  const every = playEvery(toys);

  return (((minute + (hashOf(`${pet.id}:play`) % every)) % every) + every) % every;
};

/** The level `need` falls to `minutes` after it was last seen to, for `species`. */
const fallen = (species: PetSpecies, need: PetNeed, minutes: number): number => {
  return Math.max(
    0,
    Math.min(100, 100 - (drainPerHour[species][need] * Math.max(0, minutes)) / 60),
  );
};

/**
 * How `pet` is doing at `minute`, with `toys` of its own to play with. Its
 * hunger falls from when it last ate, and its fun from its last game: with
 * toys it plays on its own every so often (`playEvery`), and without any it
 * has had nothing to play with since it came home. Every player works out
 * the same from the same minutes, so nothing is written as they fall.
 */
export const petLevelsAt = (pet: StoredPet, toys: number, minute: number): PetLevels => {
  const sincePlayed =
    toys === 0 ? minute - pet.adoptedAt : Math.max(0, intoPlay(pet, toys, minute) - playMinutes);

  return {
    fed: fallen(pet.species, "fed", minute - pet.fedAt),
    play: fallen(pet.species, "play", Math.min(sincePlayed, minute - pet.adoptedAt)),
  };
};

/** How a need stands, broadly, as a tank's cares do. */
export type PetBand = "fine" | "fading" | "neglected";

/** A need's band from its level. */
export const petBandOf = (level: number): PetBand => {
  return level >= 50 ? "fine" : level >= 20 ? "fading" : "neglected";
};

/** What the HUD calls each need, and how it reads in each band. */
export const petNeedWords: Readonly<
  Record<PetNeed, { readonly label: string; readonly bands: Readonly<Record<PetBand, string>> }>
> = {
  fed: { label: "Fed", bands: { fine: "Full", fading: "Peckish", neglected: "Hungry" } },
  play: { label: "Play", bands: { fine: "Happy", fading: "Restless", neglected: "Bored" } },
};
