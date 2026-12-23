import { segmentCrossing } from "../geometry/crossings";
import type { Vec2 } from "../geometry/vec2";
import type { Area } from "../lot/lot";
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

/** Whether a step from one point to another is blocked, however the blockers are kept. */
export type StepCheck = (a: Vec2, b: Vec2) => boolean;

/** The cells a person can step to from `cell`, where `blocked` says which steps can't be taken. */
export const neighboursOf = (blocked: StepCheck, area: Area, cell: NavCell): NavCell[] => {
  const from = navCellCentre(area, cell);

  return steps
    .map((step) => ({ col: cell.col + step.col, row: cell.row + step.row }))
    .filter((next) => containsCell(area, next))
    .filter((next) => !blocked(from, navCellCentre(area, next)));
};

/**
 * The cells a person can step to from `cell`. This, with the distance between
 * cell centres, is all a path-finder such as A* needs; build `blockers` once per
 * plan with `navBlockers` and reuse them for every step.
 */
export const getNavNeighbours = (
  blockers: readonly NavBlocker[],
  area: Area,
  cell: NavCell,
): NavCell[] => {
  return neighboursOf((a, b) => isStepBlocked(blockers, a, b), area, cell);
};
