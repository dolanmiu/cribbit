import type { ShopKind } from "./furniture";
import { limits } from "./limits";
import { type AquaticPlantKind, aquaticPlantKinds } from "./petSupply";
import type { DocumentSchema, IntegerSpec, Timestamp } from "./schema";

/**
 * How many plants each aquarium has room for, by its size. The rules hold a
 * tank to it, so they live here rather than with the rest of the catalogue.
 */
export const plantRoom: Readonly<Partial<Record<ShopKind, number>>> = {
  fishbowl: 2,
  "fish-tank": 4,
  aquarium: 7,
};

/** The most plants any tank has room for. */
export const mostPlants = Math.max(...Object.values(plantRoom));

/**
 * What grows in an aquarium, under `cribs/{cribId}/plantings/{furnitureId}`,
 * as a count of every plant there is. It's kept apart from the tank's upkeep
 * so feeding and planting never write over each other. A plant only goes in
 * as the same write takes it from the crib's supplies, and only comes out as
 * it goes back, which the rules check plant by plant.
 */
export type PlantingDocument = {
  readonly plants: Readonly<Record<AquaticPlantKind, number>>;
  /** Who last planted something, or took it out. */
  readonly changedBy: string;
  readonly changedAt: Timestamp;
};

const count: IntegerSpec = { kind: "int", min: 0, max: mostPlants };

export const plantingSchema: DocumentSchema<PlantingDocument> = {
  plants: {
    kind: "shape",
    fields: Object.fromEntries(aquaticPlantKinds.map((kind) => [kind, count])) as DocumentSchema<
      Record<AquaticPlantKind, number>
    >,
  },
  changedBy: { kind: "string", maxLength: limits.id },
  changedAt: { kind: "timestamp" },
};
