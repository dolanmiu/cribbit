import {
  furnitureSpecs,
  justTended,
  plantingOf,
  plantsIn,
  type StoredPlanting,
  type StoredTank,
  tankBandOf,
  tankLevelsAt,
  tankOf,
} from "@punktown/crib";
import type { PlacedFurniture } from "@punktown/crib/ground";

import type { TankLook } from "../FurnitureModel/TankPieces/tankLook";

/**
 * How well kept every tank among `furniture` looks at `minute`, by piece,
 * from how each was last `tanks` kept and what's in its `plantings`, so the
 * meadow draws its fish fed or hungry, its glass clean or grimy and its
 * plants where they grow. Written out as JSON, so it can be
 * kept the same while nothing changes how a tank looks, not redrawn every
 * time the clock ticks.
 */
export const tankLooksAt = (
  furniture: readonly PlacedFurniture[],
  tanks: readonly StoredTank[],
  plantings: readonly StoredPlanting[],
  minute: number,
): string => {
  const looks = furniture.flatMap(({ id, kind }): [string, TankLook][] => {
    const { habitat } = furnitureSpecs[kind];

    if (habitat === undefined) {
      return [];
    }

    const kept = tankOf(tanks, id);
    const levels = tankLevelsAt(habitat, kept, minute);

    return [
      [
        id,
        {
          tend: tankBandOf(levels.tend),
          clean: tankBandOf(levels.clean),
          tended: justTended(kept, minute),
          plants: plantsIn(plantingOf(plantings, id)),
        },
      ],
    ];
  });

  return JSON.stringify(looks);
};

/** The looks `tankLooksAt` wrote out, by piece. */
export const tankLooksFrom = (written: string): ReadonlyMap<string, TankLook> => {
  return new Map(JSON.parse(written) as [string, TankLook][]);
};
