import {
  mostPets,
  type PetBasket,
  petBasketLines,
  petSpeciesNames,
  plantRoomOf,
  type StoredPet,
} from "@punktown/crib";
import {
  type FurnitureKind,
  isPetFood,
  type PetSpecies,
  petSpecies,
  petSupplyFor,
  type PetSupplyKind,
} from "@punktown/models";

const plural = (count: number, one: string, many = `${one}s`): string => {
  return `${count} ${count === 1 ? one : many}`;
};

/** Why the basket can't go through yet, a line for each reason. */
export const petHitchLines = (short: number): string[] => {
  return short > 0 ? [`That's ${plural(short, "acorn")} more than the town has.`] : [];
};

/** What a supply is to the crib: a plant to plant, or a pet's meal or toy. */
const sortOf = (kind: PetSupplyKind): "plant" | "meal" | "toy" => {
  return !(kind in petSupplyFor) ? "plant" : isPetFood(kind) ? "meal" : "toy";
};

/** What becomes of each sort of thing once it's home. */
const onceHome = {
  plant: (count: number) => `plant ${count === 1 ? "it" : "them"} from an aquarium's card.`,
  meal: () => "your pets eat on their own when they're hungry.",
  toy: () => "your pets play with them on their own.",
} as const;

/** What a basket brought home, and what becomes of it. */
export const broughtHomeLine = (basket: PetBasket): string => {
  const lines = petBasketLines(basket);
  const count = lines.reduce((sum, line) => sum + line.count, 0);
  const sorts = [...new Set(lines.map(({ kind }) => sortOf(kind)))];

  if (sorts.length !== 1) {
    return `Brought home ${plural(count, "thing")} for the town's creatures.`;
  }

  const [sort] = sorts;
  const what = count === 1 ? `a ${sort}` : plural(count, sort);

  return `Brought home ${what}: ${onceHome[sort](count)}`;
};

/** A word for a basket of plants with nowhere to plant them, or none when there's somewhere. */
export const nowhereToPlant = (
  basket: PetBasket,
  kinds: readonly FurnitureKind[],
): string | null => {
  const hasPlants = petBasketLines(basket).some(({ kind }) => sortOf(kind) === "plant");

  return !hasPlants || kinds.some((kind) => plantRoomOf(kind) > 0)
    ? null
    : "Nowhere to plant these yet: put an aquarium in the town from Buy mode's Tanks aisle.";
};

/** A word for a basket with food or toys for a kind of pet the crib has none of. */
export const nobodyFor = (basket: PetBasket, pets: readonly StoredPet[]): string | null => {
  const wanted = new Set(
    petBasketLines(basket).flatMap(({ kind }): PetSpecies[] =>
      kind in petSupplyFor ? [petSupplyFor[kind as keyof typeof petSupplyFor]] : [],
    ),
  );
  const missing = petSpecies.filter(
    (species) => wanted.has(species) && !pets.some((pet) => pet.species === species),
  );

  return missing.length === 0
    ? null
    : `No ${missing.map((species) => petSpeciesNames[species]).join(" or ")} at home for these yet: adopt one from the Cats & dogs aisle.`;
};

/** Why a pet can't come home yet, a line for each reason. */
export const adoptionHitches = (
  short: number,
  pets: readonly StoredPet[],
  name: string,
): string[] => {
  return [
    ...(short > 0 ? [`That's ${plural(short, "acorn")} more than the town has.`] : []),
    ...(pets.length >= mostPets
      ? [`The town has ${plural(mostPets, "pet")} already, as many as it can keep.`]
      : []),
    ...(name.trim() === "" ? ["Give it a name first."] : []),
    ...(pets.some((pet) => pet.name === name.trim())
      ? [`There's a ${name.trim()} at home already.`]
      : []),
  ];
};

/** What the shop says once a pet is on its way home. */
export const adoptedLine = (name: string, species: PetSpecies): string => {
  return `${name} is home! Get some ${species} food in from the Pet food aisle.`;
};
