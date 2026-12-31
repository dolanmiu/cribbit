import {
  petBandOf,
  type PetDoing,
  type PetNeed,
  petNeedWords,
  petSupplySpecs,
  type StoredPet,
} from "@punktown/crib";
import type { PetSupplyKind } from "@punktown/models";

/** A supply's name in the middle of a sentence: "tuna", "the ball of yarn". */
const lower = (kind: PetSupplyKind): string => {
  return petSupplySpecs[kind].name.toLowerCase();
};

/** What a pet is up to, as its card says it. */
export const doingLine = (pet: Pick<StoredPet, "species">, doing: PetDoing): string => {
  switch (doing.kind) {
    case "eating": {
      return `Eating ${lower(doing.food)}.`;
    }
    case "playing": {
      return `Playing with the ${lower(doing.toy)}.`;
    }
    case "napping": {
      return pet.species === "cat" ? "Curled up asleep." : "Snoozing in a heap.";
    }
    case "waiting": {
      return "Sitting by an empty bowl.";
    }
    case "pottering": {
      return pet.species === "cat" ? "Pottering about the crib." : "Sniffing about the crib.";
    }
  }
};

/** How a need reads on the card: "Full", "Restless". */
export const needReading = (need: PetNeed, level: number): string => {
  return petNeedWords[need].bands[petBandOf(level)];
};

/** What the crib has in for the pet to eat, as the card says it. */
export const mealsLine = (name: string, meals: number): string => {
  return meals === 0
    ? `No food in for ${name}.`
    : `${meals} ${meals === 1 ? "meal" : "meals"} in for ${name}.`;
};

/** What the pet has to play with, as the card says it. */
export const toysLine = (toys: readonly PetSupplyKind[]): string => {
  return toys.length === 0
    ? "No toys of its own yet."
    : `Plays with: ${toys.map((kind) => petSupplySpecs[kind].name).join(", ")}.`;
};
