import { distance, type Vec2 } from "../geometry/vec2";
import { type Area, clampToLot } from "../lot/lot";
import { indexBlockers, isStepBlockedIn } from "./blockerIndex";
import type { NavBlocker } from "./navBlockers";
import { type NavCell, navCellAt, navCellCentre, navCellKey } from "./navGrid";
import { neighboursOf, type StepCheck } from "./navNeighbours";
import { createVisitQueue } from "./visitQueue";

type Visit = {
  readonly cell: NavCell;
  /** How far it is from the start along the best way found so far. */
  readonly cost: number;
  readonly from: string | null;
};

/** The cells from the start to `key`, by following each visit back to where it came from. */
const cellsTo = (visits: ReadonlyMap<string, Visit>, key: string): NavCell[] => {
  const cells: NavCell[] = [];

  for (let visit = visits.get(key); visit !== undefined;) {
    cells.unshift(visit.cell);
    visit = visit.from === null ? undefined : visits.get(visit.from);
  }

  return cells;
};

/** Drops every corner the path can cut straight past, so a walk is a few straight legs. */
const pullTaut = (blocked: StepCheck, points: readonly Vec2[]): Vec2[] => {
  const taut = [points[0]];
  let anchor = 0;

  while (anchor < points.length - 1) {
    let reach = points.length - 1;

    while (reach > anchor + 1 && blocked(points[anchor], points[reach])) {
      reach -= 1;
    }

    taut.push(points[reach]);
    anchor = reach;
  }

  return taut;
};

/**
 * The way to walk from `from` to `to` across `area`, around every wall, as a
 * few straight legs. Where nothing stands between them it is one; otherwise A*
 * finds the shortest way over the nav grid, and the path is pulled taut. It is
 * `null` when walls shut `to` away, as a room with no door does. The blockers
 * are sorted by where they lie first, and the cheapest visit kept on a heap,
 * so even a search of the whole meadow stays quick.
 */
export const findPath = (
  blockers: readonly NavBlocker[],
  area: Area,
  from: Vec2,
  to: Vec2,
): Vec2[] | null => {
  const index = indexBlockers(blockers);
  const blocked: StepCheck = (a, b) => isStepBlockedIn(index, a, b);

  if (!blocked(from, to)) {
    return [from, to];
  }

  const start = navCellAt(area, clampToLot(area, from));
  const goal = navCellKey(navCellAt(area, clampToLot(area, to)));
  const toGoal = (cell: NavCell) => distance(navCellCentre(area, cell), to);
  const visits = new Map<string, Visit>();
  const settled = new Set<string>();
  const open = createVisitQueue();

  visits.set(navCellKey(start), { cell: start, cost: 0, from: null });
  open.push(navCellKey(start), toGoal(start));

  for (let key = open.pop(); key !== null; key = open.pop()) {
    if (settled.has(key)) {
      continue;
    }

    if (key === goal) {
      const centres = cellsTo(visits, key).map((cell) => navCellCentre(area, cell));

      // The start and goal cells' centres stay in, for pulling taut to drop:
      // a spot near a wall can't always be reached straight from the next cell.
      return pullTaut(blocked, [from, ...centres, to]);
    }

    settled.add(key);

    const visit = visits.get(key) as Visit;

    for (const next of neighboursOf(blocked, area, visit.cell)) {
      const nextKey = navCellKey(next);
      const cost =
        visit.cost + distance(navCellCentre(area, visit.cell), navCellCentre(area, next));
      const known = visits.get(nextKey);

      if (!settled.has(nextKey) && (known === undefined || cost < known.cost)) {
        visits.set(nextKey, { cell: next, cost, from: key });
        open.push(nextKey, cost + toGoal(next));
      }
    }
  }

  return null;
};
