import { type OpeningKind, openingSpecs } from "../building/openings/openingKind";
import type { WallSegment } from "../building/walls/wallSegment";

/**
 * Wall proportions in world units, where one tile is one unit. Walls stand a
 * little taller than the cottage so rooms read clearly from the isometric camera.
 */
export const wallSize = {
  height: 1.25,
  thickness: 0.12,
  /** Sunk slightly into the meadow so no gap shows under a wall. */
  base: -0.06,
} as const;

/** The material a box is made of, so fittings can be coloured apart from the wall. */
export type WallPart = "wall" | "door" | "glass";

/** A box in a wall's own frame: `along` from the wall's midpoint, `up` from its foot. */
export type WallBox = {
  readonly part: WallPart;
  readonly along: number;
  readonly up: number;
  readonly length: number;
  readonly height: number;
};

/** Where a segment stands and which way it faces, for placing its group in the scene. */
export type SegmentPlacement = {
  readonly x: number;
  readonly z: number;
  /** Rotation about +y that turns the group's +x axis along the segment. */
  readonly angle: number;
  readonly length: number;
};

export function placeSegment(segment: WallSegment): SegmentPlacement {
  const dx = segment.to.x - segment.from.x;
  const dz = segment.to.z - segment.from.z;

  return {
    x: (segment.from.x + segment.to.x) / 2,
    z: (segment.from.z + segment.to.z) / 2,
    angle: Math.atan2(-dz, dx),
    length: Math.hypot(dx, dz),
  };
}

type Span = readonly [number, number];

function box(part: WallPart, length: number, [x0, x1]: Span, [y0, y1]: Span): WallBox {
  return {
    part,
    along: (x0 + x1) / 2 - length / 2,
    up: (y0 + y1) / 2,
    length: x1 - x0,
    height: y1 - y0,
  };
}

const fillParts: Readonly<Record<OpeningKind, WallPart>> = { door: "door", window: "glass" };

/**
 * Cuts a fitting's hole out of a wall as up to four solid boxes around it, plus the
 * fitting itself. Every fitting shares this, so a new one is only a new spec.
 */
export function wallBoxes(length: number, opening: OpeningKind | null): WallBox[] {
  const { height } = wallSize;

  if (opening === null) {
    return [box("wall", length, [0, length], [0, height])];
  }

  const { width, sill, head } = openingSpecs[opening];
  const gap: Span = [(length - width) / 2, (length + width) / 2];

  return [
    box("wall", length, [0, gap[0]], [0, height]),
    box("wall", length, [gap[1], length], [0, height]),
    box("wall", length, gap, [0, sill]),
    box("wall", length, gap, [head, height]),
    box(fillParts[opening], length, gap, [sill, head]),
  ].filter((piece) => piece.height > 0);
}
