import { closestOnPath, type Path, pathLength, pointAlong, slicePath } from "../geometry/polyline";
import { distance, type Vec2 } from "../geometry/vec2";
import { openingSpecs } from "../openings/openingKind";
import {
  type BuildPlan,
  type NodeId,
  type Opening,
  type OpeningId,
  openingsOn,
  type Wall,
  type WallId,
  type WallNode,
} from "./buildPlan";

/**
 * A plan being edited. Joining walls is graph surgery (split here, join there),
 * which reads far more clearly as steps on a private copy than as nested spreads.
 * Only the plan reducer makes drafts, so plans stay immutable to everyone else.
 */
export type PlanDraft = {
  nodes: Record<NodeId, WallNode>;
  walls: Record<WallId, Wall>;
  openings: Record<OpeningId, Opening>;
  nextId: number;
};

/**
 * How close two joints must be to count as one. Drawing by hand is never exact,
 * so a wall that ends this near another wall or joint is joined to it.
 */
export const joinTolerance = 0.08;

export const draftOf = (plan: BuildPlan): PlanDraft => {
  return {
    nodes: { ...plan.nodes },
    walls: { ...plan.walls },
    openings: { ...plan.openings },
    nextId: plan.nextId,
  };
};

const allocate = (draft: PlanDraft, prefix: string): string => {
  const id = `${prefix}${draft.nextId}`;

  draft.nextId += 1;

  return id;
};

export const addNode = (draft: PlanDraft, at: Vec2): NodeId => {
  const id = allocate(draft, "n");

  draft.nodes[id] = { id, at };

  return id;
};

/** Adds a wall, pinning its path's ends to its nodes so joints never drift apart. */
export const addWall = (draft: PlanDraft, from: NodeId, to: NodeId, path: Path): WallId => {
  const id = allocate(draft, "w");

  draft.walls[id] = {
    id,
    from,
    to,
    path: [draft.nodes[from].at, ...path.slice(1, -1), draft.nodes[to].at],
  };

  return id;
};

/** Takes a wall down along with every fitting still set into it. */
export const deleteWall = (draft: PlanDraft, wall: WallId): void => {
  for (const opening of openingsOn(draft, wall)) {
    delete draft.openings[opening.id];
  }

  delete draft.walls[wall];
};

/**
 * Splits a wall at an offset so something can join it there, and returns the
 * joint. Near an end it reuses that end instead of leaving a sliver. Fittings
 * move to whichever half holds them; one the split would cut through is lost.
 */
export const splitWall = (draft: PlanDraft, wallId: WallId, offset: number): NodeId => {
  const wall = draft.walls[wallId];
  const length = pathLength(wall.path);

  if (offset < joinTolerance) {
    return wall.from;
  }

  if (offset > length - joinTolerance) {
    return wall.to;
  }

  const node = addNode(draft, pointAlong(wall.path, offset));
  const first = addWall(draft, wall.from, node, slicePath(wall.path, 0, offset));
  const second = addWall(draft, node, wall.to, slicePath(wall.path, offset, length));

  for (const opening of openingsOn(draft, wallId)) {
    const isCut = Math.abs(opening.offset - offset) < openingSpecs[opening.kind].width / 2;
    const isFirst = opening.offset < offset;

    if (!isCut) {
      draft.openings[opening.id] = isFirst
        ? { ...opening, wall: first }
        : { ...opening, wall: second, offset: opening.offset - offset };
    }
  }

  deleteWall(draft, wallId);

  return node;
};

/**
 * The joint for a point: an existing joint close by, else a new joint splitting
 * the wall close by, else a new free-standing joint.
 */
export const resolveNode = (draft: PlanDraft, at: Vec2): NodeId => {
  const node = Object.values(draft.nodes).find(
    (candidate) => distance(candidate.at, at) <= joinTolerance,
  );

  if (node !== undefined) {
    return node.id;
  }

  const hit = Object.values(draft.walls)
    .map((wall) => ({ wall: wall.id, ...closestOnPath(wall.path, at) }))
    .find((candidate) => candidate.distance <= joinTolerance);

  return hit === undefined ? addNode(draft, at) : splitWall(draft, hit.wall, hit.offset);
};
