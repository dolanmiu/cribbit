import { closestOnPath, type Path } from "../geometry/polyline";
import type { Vec2 } from "../geometry/vec2";
import { type OpeningKind, openingSpecs } from "../openings/openingKind";

export type NodeId = string;
export type WallId = string;
export type OpeningId = string;

/** Where walls end, meet or cross. Every wall runs between two of these. */
export type WallNode = {
  readonly id: NodeId;
  readonly at: Vec2;
};

/**
 * A stretch of wall between two joints, following any line, curved or straight.
 * Its path starts exactly at `from` and ends exactly at `to`; a closed loop with
 * no other joints starts and ends at the same node.
 */
export type Wall = {
  readonly id: WallId;
  readonly from: NodeId;
  readonly to: NodeId;
  readonly path: Path;
};

/** A fitting set into a wall, centred `offset` along the wall's path from its `from` end. */
export type Opening = {
  readonly id: OpeningId;
  readonly wall: WallId;
  readonly kind: OpeningKind;
  readonly offset: number;
};

/**
 * Everything the household has built, as plain immutable data. Walls form a
 * graph through their nodes, which is what lets rooms be found and lets a wall
 * be drawn across another. `nextId` numbers new pieces so ids are never reused.
 */
export type BuildPlan = {
  readonly nodes: Readonly<Record<NodeId, WallNode>>;
  readonly walls: Readonly<Record<WallId, Wall>>;
  readonly openings: Readonly<Record<OpeningId, Opening>>;
  readonly nextId: number;
};

export const emptyPlan: BuildPlan = { nodes: {}, walls: {}, openings: {}, nextId: 1 };

/** The id the next fitting will get, so a gesture can keep hold of what it just fitted. */
export const nextOpeningId = (plan: BuildPlan): OpeningId => {
  return `o${plan.nextId}`;
};

/** The fittings in one wall, in order along it. */
export const openingsOn = (plan: BuildPlan, wall: WallId): Opening[] => {
  return Object.values(plan.openings)
    .filter((opening) => opening.wall === wall)
    .sort((a, b) => a.offset - b.offset);
};

/** The walls that end at a node. A loop through only that node is listed once. */
export const wallsAt = (plan: BuildPlan, node: NodeId): Wall[] => {
  return Object.values(plan.walls).filter((wall) => wall.from === node || wall.to === node);
};

/** The fitting whose gap covers the point of a wall nearest `at`, if any. */
export const openingNear = (plan: BuildPlan, wall: WallId, at: Vec2): Opening | null => {
  const { offset } = closestOnPath(plan.walls[wall].path, at);

  return (
    openingsOn(plan, wall).find(
      (opening) => Math.abs(opening.offset - offset) <= openingSpecs[opening.kind].width / 2,
    ) ?? null
  );
};
