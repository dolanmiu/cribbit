import type { Vec2 } from "../../geometry/vec2";
import type { Area } from "../../lot/lot";

/** Points, and the faces drawn between them, each naming its corners anticlockwise in x–z. */
export type Mesh = {
  readonly points: readonly Vec2[];
  readonly faces: readonly (readonly number[])[];
};

/** Names the line between two points alike, whichever way it's walked. */
export const lineKey = (a: number, b: number): string => {
  return a < b ? `${a}-${b}` : `${b}-${a}`;
};

/**
 * `area` filled edge to edge with triangles, `across` along x and `down` rows
 * along z. Every other row is shifted half a triangle, and ends in half ones
 * so the sides stay straight.
 */
export const triangulate = (area: Area, across: number, down: number): Mesh => {
  const points: Vec2[] = [];
  const width = (area.maxX - area.minX) / across;
  const depth = (area.maxZ - area.minZ) / down;
  const rows = Array.from({ length: down + 1 }, (_, row) => {
    const evenly = (count: number, shift: number) =>
      Array.from({ length: count }, (_step, step) => area.minX + (step + shift) * width);
    const xs =
      row % 2 === 0 ? evenly(across + 1, 0) : [area.minX, ...evenly(across, 0.5), area.maxX];

    return xs.map((x) => points.push({ x, z: area.minZ + row * depth }) - 1);
  });

  // Between each pair of rows, whichever's next point comes first takes the next triangle.
  const faces = rows.slice(1).flatMap((far, index) => {
    const near = rows[index];
    const strip: number[][] = [];
    let [n, f] = [0, 0];

    while (n < near.length - 1 || f < far.length - 1) {
      const nextNear = n < near.length - 1 ? points[near[n + 1]].x : Infinity;
      const nextFar = f < far.length - 1 ? points[far[f + 1]].x : Infinity;

      if (nextNear < nextFar) {
        strip.push([near[n], near[n + 1], far[f]]);
        n += 1;
      } else {
        strip.push([near[n], far[f + 1], far[f]]);
        f += 1;
      }
    }

    return strip;
  });

  return { points, faces };
};
