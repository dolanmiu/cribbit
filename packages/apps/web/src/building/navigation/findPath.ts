import { distance, type Vec2 } from "../geometry/vec2";
import { clampToLot, type Lot } from "../lot/lot";
import type { NavBlocker } from "./navBlockers";
import { type NavCell, navCellAt, navCellCentre, navCellKey } from "./navGrid";
import { getNavNeighbours, isStepBlocked } from "./navNeighbours";

type Visit = {
  readonly cell: NavCell;
  /** How far it is from the start along the best way found so far. */
  readonly cost: number;
  /** That cost plus a straight line to the goal, which A* takes the least of first. */
  readonly estimate: number;
  readonly from: string | null;
};

/** The cheapest visit still waiting, taken out of `open`. */
const takeCheapest = (open: Map<string, Visit>): [string, Visit] => {
  let best: [string, Visit] | null = null;

  for (const entry of open) {
    if (best === null || entry[1].estimate < best[1].estimate) {
      best = entry;
    }
  }

  open.delete((best as [string, Visit])[0]);

  return best as [string, Visit];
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
const pullTaut = (blockers: readonly NavBlocker[], points: readonly Vec2[]): Vec2[] => {
  const taut = [points[0]];
  let anchor = 0;

  while (anchor < points.length - 1) {
    let reach = points.length - 1;

    while (reach > anchor + 1 && isStepBlocked(blockers, points[anchor], points[reach])) {
      reach -= 1;
    }

    taut.push(points[reach]);
    anchor = reach;
  }

  return taut;
};

/**
 * The way to walk from `from` to `to` across the lot, around every wall, as a
 * few straight legs. Where nothing stands between them it is one; otherwise A*
 * finds the shortest way over the nav grid, and the path is pulled taut. It is
 * `null` when walls shut `to` away, as a room with no door does.
 */
export const findPath = (
  blockers: readonly NavBlocker[],
  area: Lot,
  from: Vec2,
  to: Vec2,
): Vec2[] | null => {
  if (!isStepBlocked(blockers, from, to)) {
    return [from, to];
  }

  const start = navCellAt(area, clampToLot(area, from));
  const goal = navCellKey(navCellAt(area, clampToLot(area, to)));
  const toGoal = (cell: NavCell) => distance(navCellCentre(area, cell), to);
  const visits = new Map<string, Visit>();
  const open = new Map<string, Visit>();
  const first: Visit = { cell: start, cost: 0, estimate: toGoal(start), from: null };

  visits.set(navCellKey(start), first);
  open.set(navCellKey(start), first);

  while (open.size > 0) {
    const [key, visit] = takeCheapest(open);

    if (key === goal) {
      const centres = cellsTo(visits, key).map((cell) => navCellCentre(area, cell));

      // The start and goal cells' centres stay in, for pulling taut to drop:
      // a spot near a wall can't always be reached straight from the next cell.
      return pullTaut(blockers, [from, ...centres, to]);
    }

    for (const next of getNavNeighbours(blockers, area, visit.cell)) {
      const nextKey = navCellKey(next);
      const cost =
        visit.cost + distance(navCellCentre(area, visit.cell), navCellCentre(area, next));
      const known = visits.get(nextKey);

      if (known === undefined || cost < known.cost) {
        const better = { cell: next, cost, estimate: cost + toGoal(next), from: key };

        visits.set(nextKey, better);
        open.set(nextKey, better);
      }
    }
  }

  return null;
};
