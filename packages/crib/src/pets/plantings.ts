import {
  type AquaticPlantKind,
  aquaticPlantKinds,
  type FurnitureKind,
  plantRoom,
} from "@cribbit/models";

import { type PetStock, petSupplySpecs, type PlantPlace, stockOf } from "./petSupplies";

/** What grows in one aquarium, by the id of its piece, as its planting stores it. */
export type StoredPlanting = {
  readonly furnitureId: string;
  readonly plants: Readonly<Partial<Record<AquaticPlantKind, number>>>;
};

/** The planting of the tank `furnitureId`, or `null` while nothing's been planted in it. */
export const plantingOf = (
  plantings: readonly StoredPlanting[],
  furnitureId: string,
): StoredPlanting | null => {
  return plantings.find((planting) => planting.furnitureId === furnitureId) ?? null;
};

/** How many plants a piece of `kind` has room for: none for anything but an aquarium. */
export const plantRoomOf = (kind: FurnitureKind): number => {
  return (plantRoom as Readonly<Partial<Record<FurnitureKind, number>>>)[kind] ?? 0;
};

/**
 * Every plant growing in a tank, one entry each, in the shop's order, which
 * runs from the tall ones at the back to the lily on top. Each tank draws
 * them from this, so every player sees the same plant in the same spot.
 */
export const plantsIn = (planting: StoredPlanting | null): readonly AquaticPlantKind[] => {
  return aquaticPlantKinds.flatMap((kind) =>
    Array.from({ length: planting?.plants[kind] ?? 0 }, () => kind),
  );
};

/** A plant as a tank arranges it: where it grows, and which of the plants growing there it is. */
export type PlacedPlant = {
  readonly kind: AquaticPlantKind;
  readonly place: PlantPlace;
  /** How many plants grow in the same place before it, which picks its spot there. */
  readonly nth: number;
};

/**
 * The plants in a tank arranged as someone planting it would: each in the
 * place it grows (the back, the middle, the front or the top), taking that
 * place's spots in turn. The meadow and the tank's card both lay them out
 * from this, so a plant stands in the same spot in each.
 */
export const placedPlants = (plants: readonly AquaticPlantKind[]): readonly PlacedPlant[] => {
  const taken = new Map<PlantPlace, number>();

  return plants.map((kind) => {
    const place = petSupplySpecs[kind].grows;
    const nth = taken.get(place) ?? 0;

    taken.set(place, nth + 1);

    return { kind, place, nth };
  });
};

/**
 * Each plant in `counts` and how many, in the shop's order: what the crib
 * has ready to plant, or what grows in a tank.
 */
export const plantLines = (
  counts: PetStock,
): readonly { readonly kind: AquaticPlantKind; readonly count: number }[] => {
  return aquaticPlantKinds.flatMap((kind) => {
    const count = stockOf(counts, kind);

    return count > 0 ? [{ kind, count }] : [];
  });
};
