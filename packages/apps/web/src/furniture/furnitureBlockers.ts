import { furnitureSpecs } from "@cribbit/crib";

import type { Vec2 } from "../building/geometry/vec2";
import type { NavBlocker } from "../building/navigation/navBlockers";
import { footprintOf, type PlacedFurniture, quarterTurnsOf } from "./footprint";

/**
 * The sides of a footprint, starting with the one facing +z and going round
 * the way a quarter turn does, so `quarterTurnsOf` picks out the front.
 */
const sidesOf = (corners: {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}): NavBlocker[] => {
  const { minX, maxX, minZ, maxZ } = corners;
  const at = (x: number, z: number): Vec2 => ({ x, z });

  return [
    { from: at(minX, maxZ), to: at(maxX, maxZ) },
    { from: at(maxX, maxZ), to: at(maxX, minZ) },
    { from: at(maxX, minZ), to: at(minX, minZ) },
    { from: at(minX, minZ), to: at(minX, maxZ) },
  ];
};

/**
 * The edges of each piece critters walk round, pushed out by `clearance` so
 * a critter's middle keeps that far off. One they sit or lie in leaves its
 * front open, so they can get in; one they walk over, such as a rug, has none.
 */
export const furnitureBlockers = (
  furniture: readonly PlacedFurniture[],
  clearance: number,
): NavBlocker[] => {
  return furniture.flatMap((piece) => {
    const { blocks } = furnitureSpecs[piece.kind];

    if (blocks === "nothing") {
      return [];
    }

    const { minX, maxX, minZ, maxZ } = footprintOf(piece);
    const sides = sidesOf({
      minX: minX - clearance,
      maxX: maxX + clearance,
      minZ: minZ - clearance,
      maxZ: maxZ + clearance,
    });
    const front = quarterTurnsOf(piece.rotation);

    return blocks === "all sides" ? sides : sides.filter((_, side) => side !== front);
  });
};
