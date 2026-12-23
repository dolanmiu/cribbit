import {
  closestOnPath,
  distance,
  lerp,
  type Path,
  pathLength,
  sub,
  turnBetween,
  type Vec2,
} from "@cribbit/crib/ground";

/**
 * Drops the points a hand-drawn line does not need (Ramer–Douglas–Peucker), so a
 * wobbly drag becomes the few points the builder meant. Ends are always kept.
 */
export const simplifyPath = (points: Path, tolerance: number): Vec2[] => {
  if (points.length < 3) {
    return [...points];
  }

  const ends = [points[0], points[points.length - 1]];
  const farthest = points
    .slice(1, -1)
    .map((point, index) => ({ index: index + 1, gap: closestOnPath(ends, point).distance }))
    .reduce((best, candidate) => (candidate.gap > best.gap ? candidate : best));

  if (farthest.gap <= tolerance) {
    return ends;
  }

  return [
    ...simplifyPath(points.slice(0, farthest.index + 1), tolerance),
    ...simplifyPath(points.slice(farthest.index), tolerance).slice(1),
  ];
};

/**
 * Splits a simplified line at sharp turns, so a room drawn in one stroke keeps
 * crisp corners while gentle bends stay one smooth wall. A corner that would leave
 * a sliver shorter than `minPiece` is let go rather than split.
 */
export const splitAtCorners = (points: Path, maxTurn: number, minPiece: number): Vec2[][] => {
  const total = pathLength(points);
  const corners = points
    .map((point, index) => ({ index, along: pathLength(points.slice(0, index + 1)) }))
    .slice(1, -1)
    .filter(({ index }) => {
      const incoming = sub(points[index], points[index - 1]);
      const outgoing = sub(points[index + 1], points[index]);

      return turnBetween(incoming, outgoing) > maxTurn;
    })
    .reduce<{ index: number; along: number }[]>((kept, corner) => {
      const previous = kept.length === 0 ? 0 : kept[kept.length - 1].along;
      const roomy = corner.along - previous >= minPiece && total - corner.along >= minPiece;

      return roomy ? [...kept, corner] : kept;
    }, []);
  const cuts = [0, ...corners.map((corner) => corner.index), points.length - 1];

  return cuts.slice(1).map((end, index) => points.slice(cuts[index], end + 1));
};

/** Knot spacing for centripetal Catmull–Rom, which never loops or overshoots at tight bends. */
const knot = (a: Vec2, b: Vec2): number => {
  return Math.max(Math.sqrt(distance(a, b)), 1e-6);
};

/** A point on the centripetal Catmull–Rom curve from `p1` to `p2`, `f` of the way along. */
const catmullRom = (p0: Vec2, p1: Vec2, p2: Vec2, p3: Vec2, f: number): Vec2 => {
  const t1 = knot(p0, p1);
  const t2 = t1 + knot(p1, p2);
  const t3 = t2 + knot(p2, p3);
  const t = t1 + (t2 - t1) * f;
  const a1 = lerp(p0, p1, t / t1);
  const a2 = lerp(p1, p2, (t - t1) / (t2 - t1));
  const a3 = lerp(p2, p3, (t - t2) / (t3 - t2));
  const b1 = lerp(a1, a2, t / t2);
  const b2 = lerp(a2, a3, (t - t1) / (t3 - t1));

  return lerp(b1, b2, (t - t1) / (t2 - t1));
};

/** A point mirrored through `pivot`, standing in for the missing neighbour at an open end. */
const mirror = (point: Vec2, pivot: Vec2): Vec2 => {
  return { x: 2 * pivot.x - point.x, z: 2 * pivot.z - point.z };
};

/**
 * A smooth curve through every point, sampled about `spacing` apart. A closed
 * loop wraps round so its seam is as smooth as the rest; two points stay a
 * straight line.
 */
export const smoothPath = (points: Path, spacing: number, closed: boolean): Vec2[] => {
  if (points.length < 3) {
    return [...points];
  }

  const last = points.length - 1;
  const before = closed ? points[last - 1] : mirror(points[1], points[0]);
  const after = closed ? points[1] : mirror(points[last - 1], points[last]);
  const controls = [before, ...points, after];
  const curve = points.slice(1).flatMap((end, index) => {
    const start = points[index];
    const steps = Math.max(1, Math.ceil(distance(start, end) / spacing));

    return Array.from({ length: steps }, (_, step) =>
      catmullRom(controls[index], start, end, controls[index + 3], step / steps),
    );
  });

  return [...curve, points[last]];
};
