import {
  directionAlong,
  joinPaths,
  type Path,
  pathLength,
  reversePath,
} from "../geometry/polyline";
import { turnBetween } from "../geometry/vec2";
import { type NodeId, openingsOn, type Wall, wallsAt } from "./buildPlan";
import { addWall, deleteWall, type PlanDraft } from "./planDraft";

/**
 * A joint where two walls carry on this smoothly is no joint at all, so the walls
 * become one and no post is left standing in the middle of a curve.
 */
const smoothTurn = (35 * Math.PI) / 180;

/** A wall seen from one of its ends: its path read from there, and the node at its far end. */
type WallEnd = {
  readonly wall: Wall;
  readonly path: Path;
  readonly far: NodeId;
  readonly reversed: boolean;
};

const leaving = (wall: Wall, node: NodeId): WallEnd => {
  return wall.from === node
    ? { wall, path: wall.path, far: wall.to, reversed: false }
    : { wall, path: reversePath(wall.path), far: wall.from, reversed: true };
};

const offsetIn = (end: WallEnd, offset: number): number => {
  return end.reversed ? pathLength(end.path) - offset : offset;
};

/** Joins the two walls meeting at `node` into one when they carry on smoothly there. */
const mergeAt = (draft: PlanDraft, node: NodeId, [first, second]: readonly Wall[]): void => {
  const outgoing = leaving(second, node);
  const away = leaving(first, node);
  const incoming: WallEnd = { ...away, path: reversePath(away.path), reversed: !away.reversed };
  const incomingLength = pathLength(incoming.path);
  const turn = turnBetween(
    directionAlong(incoming.path, incomingLength),
    directionAlong(outgoing.path, 0),
  );

  if (turn > smoothTurn) {
    return;
  }

  const merged = addWall(draft, away.far, outgoing.far, joinPaths(incoming.path, outgoing.path));

  for (const opening of openingsOn(draft, first.id)) {
    draft.openings[opening.id] = {
      ...opening,
      wall: merged,
      offset: offsetIn(incoming, opening.offset),
    };
  }

  for (const opening of openingsOn(draft, second.id)) {
    const offset = incomingLength + offsetIn(outgoing, opening.offset);

    draft.openings[opening.id] = { ...opening, wall: merged, offset };
  }

  deleteWall(draft, first.id);
  deleteWall(draft, second.id);
  delete draft.nodes[node];
};

/**
 * Keeps a plan in its simplest shape after any change: joints with nothing left
 * at them are cleared, and walls that run smoothly through a joint are merged.
 */
export const tidyPlan = (draft: PlanDraft): void => {
  for (const node of Object.keys(draft.nodes)) {
    const walls = wallsAt(draft, node);
    const isLoop = walls.some((wall) => wall.from === wall.to);

    if (walls.length === 0) {
      delete draft.nodes[node];
    } else if (walls.length === 2 && !isLoop) {
      mergeAt(draft, node, walls);
    }
  }
};
