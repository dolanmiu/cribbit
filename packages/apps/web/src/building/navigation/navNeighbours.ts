import { segmentCrossing } from "../geometry/crossings";
import type { Vec2 } from "../geometry/vec2";
import type { Lot } from "../lot/lot";
import type { NavBlocker } from "./navBlockers";
import { containsCell, type NavCell, navCellCentre } from "./navGrid";

/** The eight steps out of a cell: four straight, then four diagonal. */
const steps: readonly NavCell[] = [
  { col: 1, row: 0 },
  { col: -1, row: 0 },
  { col: 0, row: 1 },
  { col: 0, row: -1 },
  { col: 1, row: 1 },
  { col: 1, row: -1 },
  { col: -1, row: 1 },
  { col: -1, row: -1 },
];

/** Whether walking straight from `a` to `b` would pass through a wall. */
export const isStepBlocked = (blockers: readonly NavBlocker[], a: Vec2, b: Vec2): boolean => {
  return blockers.some((blocker) => segmentCrossing(a, b, blocker.from, blocker.to) !== null);
};

/**
 * The cells a person can step to from `cell`. This, with the distance between
 * cell centres, is all a path-finder such as A* needs; build `blockers` once per
 * plan with `navBlockers` and reuse them for every step.
 */
export const getNavNeighbours = (
  blockers: readonly NavBlocker[],
  area: Lot,
  cell: NavCell,
): NavCell[] => {
  const from = navCellCentre(area, cell);

  return steps
    .map((step) => ({ col: cell.col + step.col, row: cell.row + step.row }))
    .filter((next) => containsCell(area, next))
    .filter((next) => !isStepBlocked(blockers, from, navCellCentre(area, next)));
};
