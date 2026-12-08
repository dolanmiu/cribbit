import {
  directionAlong,
  joinPaths,
  type Path,
  reversePath,
  signedArea,
} from "../geometry/polyline";
import { heading, type Vec2 } from "../geometry/vec2";
import type { BuildPlan, NodeId, Wall } from "./buildPlan";

/**
 * An indoor area: ground fully enclosed by walls. `outline` runs anticlockwise
 * round it and does not repeat its first point.
 */
export type Room = {
  readonly id: string;
  readonly outline: Path;
  readonly area: number;
};

/** A wall walked one way: from `origin`, along `path`, to `target`. */
type HalfWall = {
  readonly key: string;
  readonly wall: Wall;
  readonly forward: boolean;
  readonly origin: NodeId;
  readonly target: NodeId;
  readonly path: Path;
  readonly angle: number;
};

/** Walls with a free end can't enclose anything, so they are peeled away, repeatedly. */
const enclosingWalls = (walls: readonly Wall[]): Wall[] => {
  const degree = (node: NodeId, among: readonly Wall[]) =>
    among.reduce((count, wall) => count + Number(wall.from === node) + Number(wall.to === node), 0);
  const kept = walls.filter((wall) => degree(wall.from, walls) > 1 && degree(wall.to, walls) > 1);

  return kept.length === walls.length ? kept : enclosingWalls(kept);
};

const halvesOf = (wall: Wall): HalfWall[] => {
  return [true, false].map((forward) => {
    const path = forward ? wall.path : reversePath(wall.path);

    return {
      key: `${wall.id}:${forward ? "+" : "-"}`,
      wall,
      forward,
      origin: forward ? wall.from : wall.to,
      target: forward ? wall.to : wall.from,
      path,
      angle: heading(directionAlong(path, 0)),
    };
  });
};

/**
 * Finds every enclosed area by walking the wall graph and always taking the
 * sharpest turn to the right, the standard way to trace a planar graph's faces.
 * Each enclosed face comes out anticlockwise with a positive area; the open
 * ground around a group of walls comes out clockwise and is skipped.
 */
export const findRooms = (plan: BuildPlan): Room[] => {
  const halves = enclosingWalls(Object.values(plan.walls)).flatMap(halvesOf);
  const leavingSorted = (node: NodeId) =>
    halves.filter((half) => half.origin === node).sort((a, b) => a.angle - b.angle);
  const next = (half: HalfWall): HalfWall => {
    const around = leavingSorted(half.target);
    const back = around.findIndex(
      (candidate) => candidate.wall === half.wall && candidate.forward !== half.forward,
    );

    return around[(back - 1 + around.length) % around.length];
  };
  const seen = new Set<string>();

  return halves.flatMap((start) => {
    if (seen.has(start.key)) {
      return [];
    }

    const face: HalfWall[] = [];

    for (let half = start; !seen.has(half.key); half = next(half)) {
      seen.add(half.key);
      face.push(half);
    }

    const outline = face
      .map((half) => half.path)
      .reduce((joined, path) => joinPaths(joined, path))
      .slice(0, -1);
    const area = signedArea(outline);
    const id = face.map((half) => half.key).sort()[0];

    return area > 1e-6 ? [{ id: `room ${id}`, outline, area }] : [];
  });
};

/** Whether a point is indoors in a room, so behaviour can tell inside from out. */
export const isInRoom = (room: Room, point: Vec2): boolean => {
  return room.outline.reduce((inside, a, index) => {
    const b = room.outline[(index - 1 + room.outline.length) % room.outline.length];
    const crosses =
      a.z > point.z !== b.z > point.z &&
      point.x < ((b.x - a.x) * (point.z - a.z)) / (b.z - a.z) + a.x;

    return crosses ? !inside : inside;
  }, false);
};
