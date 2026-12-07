import type { Lot } from "../../building/grid/lot";

/**
 * Line-segment vertex positions for every grid line on a lot, flattened for a
 * buffer attribute so the whole grid is one draw call.
 */
export function gridLinePositions(lot: Lot, y: number): Float32Array {
  const xs = Array.from({ length: lot.maxX - lot.minX + 1 }, (_, index) => lot.minX + index);
  const zs = Array.from({ length: lot.maxZ - lot.minZ + 1 }, (_, index) => lot.minZ + index);

  return new Float32Array([
    ...xs.flatMap((x) => [x, y, lot.minZ, x, y, lot.maxZ]),
    ...zs.flatMap((z) => [lot.minX, y, z, lot.maxX, y, z]),
  ]);
}
