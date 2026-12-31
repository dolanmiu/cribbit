import type { Patch, Path, Vec2 } from "@punktown/crib/ground";

/** Less than this far over a line is only rounding. */
const touching = 1e-7;

/** How far to the left of the line from one corner to the next a place is, going by twice the area between them. */
const leftOf = (from: Vec2, to: Vec2, at: Vec2): number =>
  (to.x - from.x) * (at.z - from.z) - (to.z - from.z) * (at.x - from.x);

/** The corners of a patch in the order that has the inside of it on the left. */
const leftward = (patch: Patch): Patch => {
  const turn = patch.reduce(
    (sum, at, index) => sum + leftOf(patch[0], at, patch[(index + 1) % patch.length]),
    0,
  );

  return turn < 0 ? [...patch].reverse() : patch;
};

/** The part of an outline to the left of a line, or to the right of it. */
const beside = (outline: Path, from: Vec2, to: Vec2, side: 1 | -1): Vec2[] => {
  const over = outline.map((at) => leftOf(from, to, at) * side);

  return outline.flatMap((at, index) => {
    const next = (index + 1) % outline.length;
    const [own, other] = [over[index], over[next]];
    const crossed = (own > touching && other < -touching) || (own < -touching && other > touching);
    const share = own / (own - other);

    return [
      ...(own >= -touching ? [at] : []),
      ...(crossed
        ? [
            {
              x: at.x + (outline[next].x - at.x) * share,
              z: at.z + (outline[next].z - at.z) * share,
            },
          ]
        : []),
    ];
  });
};

/** Whether an outline has any ground in it to speak of. */
const isAnything = (outline: Path): boolean => {
  const area = outline.reduce(
    (sum, at, index) => sum + leftOf(outline[0], at, outline[(index + 1) % outline.length]),
    0,
  );

  return outline.length > 2 && Math.abs(area) > 1e-6;
};

/** Whether a place is within a patch. */
export const isWithin = (patch: Patch, at: Vec2): boolean => {
  const corners = leftward(patch);

  return corners.every(
    (from, index) => leftOf(from, corners[(index + 1) % corners.length], at) > 0,
  );
};

/**
 * What's left of a patch once others are cut out of it, as patches themselves,
 * since a face of a house is drawn as one with no dents or holes. Whatever's
 * outside each side of a hole in turn is a piece, and what's inside them all
 * is gone.
 */
export const cutOut = (outline: Patch, holes: readonly Patch[]): Patch[] => {
  return holes.reduce<Patch[]>(
    (pieces, hole) =>
      pieces.flatMap((piece) => {
        const sides = leftward(hole);
        const kept: Patch[] = [];
        let left: Patch = piece;

        for (const [index, from] of sides.entries()) {
          const to = sides[(index + 1) % sides.length];

          kept.push(beside(left, from, to, -1));
          left = beside(left, from, to, 1);
        }

        // One the hole doesn't touch stays whole, rather than in as many pieces as the hole has sides.
        return isAnything(left) ? kept.filter(isAnything) : [piece];
      }),
    [outline],
  );
};
