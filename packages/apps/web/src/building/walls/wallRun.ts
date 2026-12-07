import { type GridPoint, offsetPoint } from "../grid/gridPoint";
import type { Lot } from "../grid/lot";
import { createSegment, wallDirections, type WallSegment } from "./wallSegment";

const octant = Math.PI / 4;

/** How many steps fit between a corner and the lot's edge along one axis. */
function room(value: number, step: number, min: number, max: number): number {
  if (step === 0) {
    return Number.POSITIVE_INFINITY;
  }

  return step > 0 ? max - value : value - min;
}

/**
 * Walls are dragged like a pencil against a ruler: the end snaps to the nearest of
 * eight directions, so a run is always straight or a true 45° diagonal, and it
 * stops at the lot's edge rather than leaving it.
 */
export function snapRunEnd(start: GridPoint, target: GridPoint, lot: Lot): GridPoint {
  const dx = target.x - start.x;
  const dz = target.z - start.z;

  if (dx === 0 && dz === 0) {
    return start;
  }

  const step = wallDirections[(Math.round(Math.atan2(dz, dx) / octant) + 8) % 8];
  const along = dx * step.x + dz * step.z;
  const wanted = step.x !== 0 && step.z !== 0 ? Math.round(along / 2) : along;
  const steps = Math.min(
    wanted,
    room(start.x, step.x, lot.minX, lot.maxX),
    room(start.z, step.z, lot.minZ, lot.maxZ),
  );

  return offsetPoint(start, step, steps);
}

/** Splits a straight run into the tile-length segments the plan stores. */
export function runSegments(start: GridPoint, end: GridPoint): WallSegment[] {
  const steps = Math.max(Math.abs(end.x - start.x), Math.abs(end.z - start.z));
  const step = { x: Math.sign(end.x - start.x), z: Math.sign(end.z - start.z) };

  return Array.from({ length: steps }, (_, index) =>
    createSegment(offsetPoint(start, step, index), offsetPoint(start, step, index + 1)),
  );
}
