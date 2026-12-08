import { pathLength } from "../geometry/polyline";
import type { BuildPlan, OpeningId, WallId } from "../plan/buildPlan";
import { openingsOn } from "../plan/buildPlan";
import { type OpeningKind, openingSpecs } from "./openingKind";

/**
 * Wall a fitting keeps around it: `endGap` clear of a wall's ends, where posts
 * stand, and `between` clear of the next fitting, so frames never touch.
 */
export const openingRoom = { endGap: 0.12, between: 0.08 } as const;

type Range = readonly [number, number];

/** The stretch of wall a fitting's gap takes up, as offsets along the wall. */
export const openingSpan = (kind: OpeningKind, offset: number): Range => {
  const half = openingSpecs[kind].width / 2;

  return [offset - half, offset + half];
};

const without = (ranges: readonly Range[], [cutFrom, cutTo]: Range): Range[] => {
  return ranges.flatMap(([from, to]): Range[] =>
    [[from, Math.min(to, cutFrom)] as const, [Math.max(from, cutTo), to] as const].filter(
      ([start, end]) => start <= end,
    ),
  );
};

/**
 * The nearest place to `wanted` where a fitting's centre can sit on a wall, or
 * null if the wall has no room for it. Fittings slide rather than refuse, so the
 * builder can point roughly and still get a door. `ignore` leaves out the fitting
 * being moved, so it never blocks itself.
 */
export const fitOpening = (
  plan: BuildPlan,
  wall: WallId,
  kind: OpeningKind,
  wanted: number,
  ignore: OpeningId | null,
): number | null => {
  const half = openingSpecs[kind].width / 2;
  const length = pathLength(plan.walls[wall].path);
  const whole: Range = [openingRoom.endGap + half, length - openingRoom.endGap - half];
  const free = openingsOn(plan, wall)
    .filter((other) => other.id !== ignore)
    .map((other): Range => {
      const reach = openingSpecs[other.kind].width / 2 + openingRoom.between + half;

      return [other.offset - reach, other.offset + reach];
    })
    .reduce(without, whole[0] <= whole[1] ? [whole] : []);

  return free
    .map(([from, to]) => Math.min(to, Math.max(from, wanted)))
    .reduce<number | null>(
      (best, offset) =>
        best === null || Math.abs(offset - wanted) < Math.abs(best - wanted) ? offset : best,
      null,
    );
};
