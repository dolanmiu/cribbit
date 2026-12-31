import type { FurnitureKind } from "@punktown/models";

import { furnitureSpecs } from "../../furniture/catalogue";
import type { Vec2 } from "../geometry/vec2";
import { toScale } from "../scale";

/** Buy mode turns a piece this much at a time. */
export const quarterTurn = Math.PI / 2;

/** A piece of furniture standing in the crib, as the meadow sees it. */
export type PlacedFurniture = {
  readonly id: string;
  readonly kind: FurnitureKind;
  readonly at: Vec2;
  readonly rotation: number;
  /** The storey it stands on, left out on the ground. */
  readonly storey?: number;
};

/** Where a piece stands and which way it faces, which is all moving it changes. */
export type FurnitureSetting = Pick<PlacedFurniture, "at" | "rotation" | "storey">;

/** The square-cornered patch of ground a piece covers. */
export type Footprint = {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
};

/** How many quarter turns `rotation` is, from 0 to 3. */
export const quarterTurnsOf = (rotation: number): number => {
  return ((Math.round(rotation / quarterTurn) % 4) + 4) % 4;
};

/**
 * The ground `kind` covers along x and z when turned by `rotation`. Turned a
 * quarter either way, it lies across, so its width and depth swap.
 */
export const groundSize = (
  kind: FurnitureKind,
  rotation: number,
): { readonly width: number; readonly depth: number } => {
  const { width, depth } = toScale({
    width: furnitureSpecs[kind].width,
    depth: furnitureSpecs[kind].depth,
  });

  return quarterTurnsOf(rotation) % 2 === 0 ? { width, depth } : { width: depth, depth: width };
};

export const footprintOf = ({
  kind,
  at,
  rotation,
}: Pick<PlacedFurniture, "kind" | "at" | "rotation">): Footprint => {
  const { width, depth } = groundSize(kind, rotation);

  return {
    minX: at.x - width / 2,
    maxX: at.x + width / 2,
    minZ: at.z - depth / 2,
    maxZ: at.z + depth / 2,
  };
};

/** Less than this much shared ground is only rounding, between two pieces standing edge to edge. */
const touching = 1e-6;

/** Whether two patches of ground share any of it; touching edges don't count. */
export const overlaps = (a: Footprint, b: Footprint): boolean => {
  return (
    b.maxX - a.minX > touching &&
    a.maxX - b.minX > touching &&
    b.maxZ - a.minZ > touching &&
    a.maxZ - b.minZ > touching
  );
};
