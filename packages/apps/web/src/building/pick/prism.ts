import type { Path } from "@punktown/crib/ground";

/** A place or a direction in the scene, with `y` up. */
export type Vec3 = { readonly x: number; readonly y: number; readonly z: number };

/** The line of sight through the pointer: where it starts, and which way it goes. */
export type Ray = { readonly from: Vec3; readonly way: Vec3 };

/** An upright block with a flat top: a convex outline in plan, anticlockwise or not, between two heights. */
export type Prism = { readonly outline: Path; readonly low: number; readonly high: number };

/** Where a line of sight meets a prism: how far along it, and on which face, counting its sides from 0. */
export type PrismHit = { readonly away: number; readonly face: number | "top" | "bottom" };

export const alongRay = ({ from, way }: Ray, away: number): Vec3 => ({
  x: from.x + way.x * away,
  y: from.y + way.y * away,
  z: from.z + way.z * away,
});

/** Where a line of sight comes down to a height, or `null` if it never does. */
export const downTo = (ray: Ray, height: number): Vec3 | null => {
  const away = (height - ray.from.y) / ray.way.y;

  return Number.isFinite(away) && away > 0 ? alongRay(ray, away) : null;
};

/** Where a line of sight first enters a prism from outside, or `null` if it misses. */
export const enterPrism = (ray: Ray, { outline, low, high }: Prism): PrismHit | null => {
  const { from, way } = ray;
  const middle = {
    x: outline.reduce((sum, { x }) => sum + x, 0) / outline.length,
    z: outline.reduce((sum, { z }) => sum + z, 0) / outline.length,
  };
  // Every face as how far outside it the eye is, and how fast the line of sight closes on it.
  const faces: readonly (readonly [PrismHit["face"], number, number])[] = [
    ["top", from.y - high, -way.y],
    ["bottom", low - from.y, way.y],
    ...outline.map((a, side): [number, number, number] => {
      const b = outline[(side + 1) % outline.length];
      const [x, z] = [b.z - a.z, a.x - b.x];
      const outward = x * (a.x - middle.x) + z * (a.z - middle.z) < 0 ? -1 : 1;

      return [
        side,
        outward * (x * (from.x - a.x) + z * (from.z - a.z)),
        -outward * (x * way.x + z * way.z),
      ];
    }),
  ];
  let entered: PrismHit | null = null;
  let left = Infinity;

  for (const [face, outside, closing] of faces) {
    if (Math.abs(closing) < 1e-9) {
      if (outside > 0) {
        return null;
      }
    } else if (closing > 0) {
      const away = outside / closing;

      entered = entered === null || away > entered.away ? { away, face } : entered;
    } else {
      left = Math.min(left, outside / closing);
    }
  }

  return entered !== null && entered.away > 0 && entered.away < left ? entered : null;
};
