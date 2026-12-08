import { pathCrossings } from "../geometry/crossings";
import { type Path, pathLength, pointAlong, slicePath } from "../geometry/polyline";
import { distance } from "../geometry/vec2";
import type { NodeId } from "./buildPlan";
import { addWall, joinTolerance, type PlanDraft, resolveNode } from "./planDraft";

/** Whether a wall already runs between two joints along much the same line, as when retracing one. */
const isRetrace = (draft: PlanDraft, from: NodeId, to: NodeId, path: Path): boolean => {
  const middle = pointAlong(path, pathLength(path) / 2);

  return Object.values(draft.walls).some(
    (wall) =>
      ((wall.from === from && wall.to === to) || (wall.from === to && wall.to === from)) &&
      distance(pointAlong(wall.path, pathLength(wall.path) / 2), middle) < 0.1,
  );
};

/**
 * Builds a wall along a path, joining it into what stands. Its ends join any wall
 * or joint they touch, and wherever it crosses a wall both are split so the two
 * meet at a shared joint. That shared joint is what later lets rooms be found.
 */
export const insertPath = (draft: PlanDraft, path: Path): void => {
  const length = pathLength(path);
  const cuts = Object.values(draft.walls)
    .flatMap((wall) => pathCrossings(path, wall.path).map((crossing) => crossing.offsetA))
    .filter((offset) => offset > joinTolerance && offset < length - joinTolerance)
    .sort((a, b) => a - b)
    .filter((offset, index, all) => index === 0 || offset - all[index - 1] > joinTolerance);
  const offsets = [0, ...cuts, length];
  const nodes = offsets.map((offset) => resolveNode(draft, pointAlong(path, offset)));

  offsets.slice(1).forEach((end, index) => {
    const [from, to] = [nodes[index], nodes[index + 1]];
    const piece = slicePath(path, offsets[index], end);

    // Cuts are kept apart by `joinTolerance`, so every piece is long enough to stand.
    if (!isRetrace(draft, from, to, piece)) {
      addWall(draft, from, to, piece);
    }
  });
};
