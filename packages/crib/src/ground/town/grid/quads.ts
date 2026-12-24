import { distance, lerp, type Vec2 } from "../../geometry/vec2";
import { shuffled } from "./random";
import { lineKey, type Mesh } from "./triangles";

/** Two triangles whose corners would join squarer than this make a plot worth having. */
const leastCorner = 0.4;

/** Whether a face turns the same way at every corner, and never by too little or too much. */
const isRoomy = (points: readonly Vec2[], face: readonly number[]): boolean => {
  return face.every((corner, index) => {
    const before = points[face[(index + face.length - 1) % face.length]];
    const at = points[corner];
    const after = points[face[(index + 1) % face.length]];
    const turn = (at.x - before.x) * (after.z - at.z) - (at.z - before.z) * (after.x - at.x);

    return turn / (distance(before, at) * distance(at, after)) > leastCorner;
  });
};

/**
 * Joins triangles into four-sided faces, two at a time and by chance, until no
 * two left over are neighbours. The odd triangles left are what make the grid
 * wander: three plots, or five, meet at a corner where four would.
 */
export const pairUp = ({ points, faces }: Mesh, random: () => number): Mesh => {
  const sharing = new Map<string, number[]>();

  faces.forEach((face, index) =>
    face.forEach((corner, side) => {
      const key = lineKey(corner, face[(side + 1) % face.length]);

      sharing.set(key, [...(sharing.get(key) ?? []), index]);
    }),
  );

  const paired = new Set<number>();
  const joined = shuffled(
    [...sharing].filter(([, both]) => both.length === 2),
    random,
  ).flatMap(([key, [one, other]]) => {
    if (paired.has(one) || paired.has(other)) {
      return [];
    }

    const line = key.split("-").map(Number);
    const tip = faces[one].findIndex((corner) => !line.includes(corner));
    const [a, b, d] = [0, 1, 2].map((step) => faces[one][(tip + step) % 3]);
    const c = faces[other].find((corner) => !line.includes(corner)) ?? b;
    const face = [a, b, c, d];

    if (!isRoomy(points, face)) {
      return [];
    }

    paired.add(one);
    paired.add(other);

    return [face];
  });

  return { points, faces: [...joined, ...faces.filter((_, index) => !paired.has(index))] };
};

/** Cuts every face into four-sided ones, by joining its middle to the middle of each side. */
export const quartered = ({ points: corners, faces }: Mesh): Mesh => {
  const points = [...corners];
  const middles = new Map<string, number>();
  const middleOf = (a: number, b: number): number => {
    const key = lineKey(a, b);
    const known = middles.get(key) ?? points.push(lerp(points[a], points[b], 0.5)) - 1;

    middles.set(key, known);

    return known;
  };

  const quads = faces.flatMap((face) => {
    const sum = face.reduce(
      (total, corner) => ({ x: total.x + points[corner].x, z: total.z + points[corner].z }),
      { x: 0, z: 0 },
    );
    const middle = points.push({ x: sum.x / face.length, z: sum.z / face.length }) - 1;

    return face.map((corner, index) => [
      corner,
      middleOf(corner, face[(index + 1) % face.length]),
      middle,
      middleOf(face[(index + face.length - 1) % face.length], corner),
    ]);
  });

  return { points, faces: quads };
};
