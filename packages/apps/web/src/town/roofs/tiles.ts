import type { Sheets, Uv, Vec3 } from "../sheet/sheet";
import type { RoofCover } from "./roofCover";

/**
 * Where a slope's corners are on its tiles: courses level with the eaves, and
 * all at the same heights whichever way a slope faces.
 */
export const tiled = (corners: readonly Vec3[]): Uv[] => {
  const [a, b, c] = corners;
  const [u, v] = [b, c].map((to) => [to[0] - a[0], to[1] - a[1], to[2] - a[2]]);
  const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const level = Math.hypot(normal[0], normal[2]);
  const steep = level / Math.max(1e-6, Math.hypot(...normal));

  if (steep < 0.05) {
    return corners.map(([x, , z]) => [x, z]);
  }

  const across = [normal[2] / level, -normal[0] / level];

  return corners.map(([x, y, z]) => [x * across[0] + z * across[1], y / steep]);
};

/** A flat piece of roof, laid in level courses if it's tiled. */
export const slope = (
  sheets: Sheets,
  corners: readonly Vec3[],
  { stuff, colour }: RoofCover,
): void => {
  sheets.face(stuff, { corners, facing: [0, 1, 0], colour, uvs: tiled(corners), solid: true });
};
