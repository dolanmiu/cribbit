import { type Path, pathLength } from "../geometry/polyline";
import { simplifyPath, smoothPath, splitAtCorners } from "../geometry/smoothing";
import { distance } from "../geometry/vec2";

/**
 * How a hand-drawn stroke becomes walls, in world units and radians. Wobble under
 * `tolerance` is ironed out, turns sharper than `cornerTurn` become corners, and
 * the curve between them is resampled every `spacing`.
 */
export const strokeShaping = {
  tolerance: 0.15,
  cornerTurn: (60 * Math.PI) / 180,
  minPiece: 0.4,
  spacing: 0.2,
  /** Shorter strokes are taken as a click, not a wall. */
  minLength: 0.35,
} as const;

/**
 * Turns the points of a drag into the walls the builder meant: straight where
 * the hand was roughly straight, smooth where it curved, and split at sharp
 * corners so a room drawn in one go keeps its corners. A stroke that ends where
 * it began is a closed loop, and its seam is smoothed like the rest.
 */
export const shapeStroke = (points: Path, straight: boolean): Path[] => {
  const first = points[0];
  const last = points[points.length - 1];

  if (straight) {
    return distance(first, last) < strokeShaping.minLength ? [] : [[first, last]];
  }

  if (pathLength(points) < strokeShaping.minLength) {
    return [];
  }

  const closed = distance(first, last) < 1e-6;
  const pieces = splitAtCorners(
    simplifyPath(points, strokeShaping.tolerance),
    strokeShaping.cornerTurn,
    strokeShaping.minPiece,
  );

  return pieces.map((piece) =>
    smoothPath(piece, strokeShaping.spacing, closed && pieces.length === 1),
  );
};
