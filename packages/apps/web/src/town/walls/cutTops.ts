import type { Vec2 } from "@punktown/crib/ground";

import { mixed, townColours } from "../look/paints";
import type { Span, Stand } from "../sheet/shapes";
import type { Sheets } from "../sheet/sheet";

/**
 * How finely the top of a cut wall is drawn along its length, to follow the
 * waves in it, and finer by a corner, where it can come down steeply. The part
 * of a wall between its corner and its first window is never as long as `corner`.
 */
const fine = { along: 0.12, corner: 0.6, byCorner: 0.035 } as const;

/** How much paler a wall is inside than the paint on it. */
const freshlyCut = 0.45;

/** How much of a wall's inner half is plaster, over whatever it's built of. */
const plastered = 0.45;

/** Where a wall's outer edge, the line it's built on and its inner edge are. */
export type Rails = readonly [Vec2, Vec2, Vec2];

/**
 * Part of the top of a wall that's been cut through, from one place along it to
 * the next: its outer edge, the line it's built on, and its inner edge at each.
 */
export type CutPiece = {
  readonly from: Rails;
  readonly to: Rails;
  /** The door or window in it here, from how high to how high, where a cut goes through nothing. */
  readonly hole: Span | null;
};

const between = (a: Vec2, b: Vec2, share: number): Vec2 => ({
  x: a.x + (b.x - a.x) * share,
  z: a.z + (b.z - a.z) * share,
});

/** How far along a stand a place on the ground is. */
const alongOf = ({ at, along }: Stand, { x, z }: Vec2): number => {
  return (x - at.x) * along.x + (z - at.z) * along.z;
};

/** A place on the ground so far along a stand, and so far out from it. */
const groundAt = ({ at, along, out }: Stand, u: number, d: number): Vec2 => ({
  x: at.x + along.x * u + out.x * d,
  z: at.z + along.z * u + out.z * d,
});

/**
 * A straight wall in pieces for the top of it: a mitre at each end, where its
 * outer and inner edges stop at different places, and square across between,
 * with every door and window a piece of its own.
 */
export const cutPieces = (
  stand: Stand,
  rails: readonly [readonly [Vec2, Vec2], readonly [Vec2, Vec2], readonly [Vec2, Vec2]],
  holes: readonly { readonly along: Span; readonly up: Span }[],
): CutPiece[] => {
  const [start, end] = ([0, 1] as const).map((at) => rails.map((rail) => alongOf(stand, rail[at])));
  const depths = rails.map(
    ([at]) => (at.x - stand.at.x) * stand.out.x + (at.z - stand.at.z) * stand.out.z,
  );
  const across = (u: number) => depths.map((d) => groundAt(stand, u, d)) as unknown as Rails;
  const ends = ([0, 1] as const).map((at) => rails.map((rail) => rail[at]) as unknown as Rails);
  const [low, high] = [Math.max(...start), Math.min(...end)];
  const marks = [low, ...holes.flatMap(({ along }) => along), high];
  const middle = marks.slice(1).map((to, index): CutPiece => ({
    from: across(marks[index]),
    to: across(to),
    // Marks go wall, hole, wall, and so on along it.
    hole: index % 2 === 1 ? holes[(index - 1) / 2].up : null,
  }));

  return [
    { from: ends[0], to: across(low), hole: null },
    ...middle,
    { from: across(high), to: ends[1], hole: null },
  ];
};

/** Whether a place is as good as on the straight line between two others. */
const isBetween = (at: Vec2, a: Vec2, b: Vec2): boolean =>
  Math.abs((at.x - a.x) * (b.z - a.z) - (at.z - a.z) * (b.x - a.x)) < 1e-6;

/** No cut ever comes between these. */
const unbroken: Span = [0, 0];

/**
 * The top of a wall where it's cut through to open its house up, so it's seen
 * to be solid all the way across. It lies flat on the ground until it's drawn,
 * when the graphics card lifts it to wherever the cut comes just then. The
 * hole in each piece goes where its place on a pattern would.
 */
export const cutTops = (sheets: Sheets, pieces: readonly CutPiece[], built: string): void => {
  const core = mixed(built, townColours.trim, freshlyCut);

  for (const { from, to, hole } of pieces) {
    const long = Math.max(
      ...from.map((at, rail) => Math.hypot(to[rail].x - at.x, to[rail].z - at.z)),
    );
    const steps = Math.max(1, Math.ceil(long / (long < fine.corner ? fine.byCorner : fine.along)));
    // Square across, all of it but the plaster is one strip; a mitre bends at the line it's built on.
    const isSquare = [from, to].every(([outer, middle, inner]) => isBetween(middle, outer, inner));
    const railsAt = (step: number): readonly Vec2[] => {
      const [outer, middle, inner] = from.map((at, rail) => between(at, to[rail], step / steps));
      const plaster = between(middle, inner, 1 - plastered);

      return isSquare ? [outer, plaster, inner] : [outer, middle, plaster, inner];
    };
    const colours = [...(isSquare ? [core] : [core, core]), townColours.trim];
    const uvs = Array.from({ length: 4 }, () => hole ?? unbroken);

    for (let step = 0; step < steps; step += 1) {
      const [near, far] = [railsAt(step), railsAt(step + 1)];

      for (const [rail, colour] of colours.entries()) {
        sheets.face("cut", {
          corners: [near[rail], far[rail], far[rail + 1], near[rail + 1]].map(
            ({ x, z }) => [x, 0, z] as const,
          ),
          facing: [0, 1, 0],
          colour,
          solid: true,
          uvs,
        });
      }
    }
  }
};
