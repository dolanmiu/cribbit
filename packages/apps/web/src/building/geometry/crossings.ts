import type { Path } from "./polyline";
import { cross, distance, lerp, sub, type Vec2 } from "./vec2";

/** Slack for touching ends, so a line that meets another exactly at its end still crosses it. */
const touchSlack = 1e-9;

/**
 * Where two straight segments meet, as fractions along each, or null when they
 * miss or run parallel. Touching ends count, so nothing slips through a joint.
 */
export const segmentCrossing = (
  a0: Vec2,
  a1: Vec2,
  b0: Vec2,
  b1: Vec2,
): { readonly t: number; readonly u: number } | null => {
  const r = sub(a1, a0);
  const s = sub(b1, b0);
  const denominator = cross(r, s);

  if (Math.abs(denominator) < 1e-12) {
    return null;
  }

  const gap = sub(b0, a0);
  const t = cross(gap, s) / denominator;
  const u = cross(gap, r) / denominator;
  const within = (value: number) => value >= -touchSlack && value <= 1 + touchSlack;

  return within(t) && within(u) ? { t, u } : null;
};

/** A point where two paths cross, with how far along each path it lies. */
export type Crossing = {
  readonly at: Vec2;
  readonly offsetA: number;
  readonly offsetB: number;
};

/** Each straight piece of a path with how far along the path it starts. */
const piecesOf = (path: Path) => {
  let start = 0;

  return path.slice(1).map((end, index) => {
    const piece = { from: path[index], to: end, start };

    start += distance(piece.from, end);

    return piece;
  });
};

/**
 * Every point where two paths cross. A crossing on a shared corner is found by
 * both pieces that meet there, so near-duplicates are kept once.
 */
export const pathCrossings = (a: Path, b: Path): Crossing[] => {
  const piecesB = piecesOf(b);

  return piecesOf(a)
    .flatMap((pieceA) =>
      piecesB.map((pieceB) => {
        const hit = segmentCrossing(pieceA.from, pieceA.to, pieceB.from, pieceB.to);

        return hit === null
          ? null
          : {
              at: lerp(pieceA.from, pieceA.to, hit.t),
              offsetA: pieceA.start + hit.t * distance(pieceA.from, pieceA.to),
              offsetB: pieceB.start + hit.u * distance(pieceB.from, pieceB.to),
            };
      }),
    )
    .filter((crossing) => crossing !== null)
    .filter(
      (crossing, index, all) =>
        !all.slice(0, index).some((earlier) => distance(earlier.at, crossing.at) < 1e-7),
    );
};
