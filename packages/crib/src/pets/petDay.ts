import type { PetFoodKind, PetToyKind } from "@punktown/models";

import { hashOf } from "../hashOf";
import { eatsBelow, intoPlay, petLevelsAt, petMealMinutes, playMinutes } from "./petNeeds";
import type { StoredPet } from "./pets";

/**
 * What a pet is doing at a meadow minute, with how long it has been at it:
 * eating what it last ate, playing with one of its toys, napping, sitting
 * hungry by its bowl with nothing in for it, or pottering about the crib
 * from one of its haunts to the next.
 */
export type PetDoing =
  | { readonly kind: "eating"; readonly food: PetFoodKind; readonly since: number }
  | { readonly kind: "playing"; readonly toy: PetToyKind; readonly since: number }
  | { readonly kind: "napping"; readonly since: number }
  | { readonly kind: "waiting"; readonly since: number }
  | { readonly kind: "pottering"; readonly haunt: number; readonly since: number };

/** How long each round of a pet's day is, and how much of it goes on a nap, in meadow minutes. */
const dayRound = 6 * 60;
const napFor = { cat: 150, dog: 90 } as const;

/** How long a pet stays at one haunt before pottering on to the next, in meadow minutes. */
export const hauntMinutes = 12;

/** Minutes into a repeating round of `every`, starting at a point of the pet's own. */
const into = (pet: StoredPet, what: string, every: number, minute: number): number => {
  return (((minute + (hashOf(`${pet.id}:${what}`) % every)) % every) + every) % every;
};

/**
 * What `pet` is doing at `minute`, given the toys the crib has for it and
 * whether there's food in for it. Nobody tells a pet what to do: it eats
 * when it has just been fed, plays when a game comes round if it has a toy,
 * naps for part of every round of its day, and otherwise potters from haunt
 * to haunt. Hungry with nothing to eat, it waits by its bowl. Every player
 * works this out from the same minute, so a pet is where it is for everyone.
 */
export const petDoingAt = (
  pet: StoredPet,
  toys: readonly PetToyKind[],
  hasFood: boolean,
  minute: number,
): PetDoing => {
  const sinceFed = minute - pet.fedAt;

  if (pet.ate !== null && sinceFed >= 0 && sinceFed < petMealMinutes) {
    return { kind: "eating", food: pet.ate, since: sinceFed };
  }

  const levels = petLevelsAt(pet, toys.length, minute);

  if (!hasFood && levels.fed < eatsBelow) {
    return { kind: "waiting", since: Math.max(0, minute - pet.fedAt) };
  }

  const played = intoPlay(pet, toys.length, minute);

  if (toys.length > 0 && played < playMinutes && minute - played >= pet.adoptedAt) {
    const round = Math.floor((minute - played) / playMinutes);

    return {
      kind: "playing",
      toy: toys[hashOf(`${pet.id}:${round}`) % toys.length],
      since: played,
    };
  }

  const napped = into(pet, "nap", dayRound, minute);

  if (napped < napFor[pet.species]) {
    return { kind: "napping", since: napped };
  }

  const pottered = into(pet, "potter", hauntMinutes, minute);

  return {
    kind: "pottering",
    haunt: hashOf(`${pet.id}:${Math.floor((minute - pottered) / hauntMinutes)}`),
    since: pottered,
  };
};
