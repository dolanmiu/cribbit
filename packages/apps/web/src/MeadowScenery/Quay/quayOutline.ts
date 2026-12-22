import type { Path } from "../../building/geometry/polyline";
import { meadowGround, quay } from "../sceneryLayout";

const sidesPerCorner = 8;

/**
 * A closed path round the lot, `out` from its edge and rounded at its corners
 * so its bend matches the quay's outer one. It starts and ends halfway along a
 * side, where the seam runs straight and can't be seen.
 */
export const quayOutline = (out: number): Path => {
  const radius = Math.max(quay.corner - quay.width + out, 0.01);
  const x = meadowGround.width / 2 + out - radius;
  const z = meadowGround.depth / 2 + out - radius;
  const corners = [
    { x, z, from: 0 },
    { x: -x, z, from: 1 },
    { x: -x, z: -z, from: 2 },
    { x, z: -z, from: 3 },
  ];
  const seam = { x: x + radius, z: 0 };

  return [
    seam,
    ...corners.flatMap((corner) =>
      Array.from({ length: sidesPerCorner + 1 }, (_, side) => {
        const angle = (corner.from + side / sidesPerCorner) * (Math.PI / 2);

        return {
          x: corner.x + Math.cos(angle) * radius,
          z: corner.z + Math.sin(angle) * radius,
        };
      }),
    ),
    seam,
  ];
};
