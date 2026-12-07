/** The fittings that can be set into a wall segment, one per segment. */
export type OpeningKind = "door" | "window";

/**
 * A fitting described as data, so the renderer cuts the same hole that navigation
 * reasons about. Measurements are in world units from the foot of the wall.
 */
export type OpeningSpec = {
  readonly label: string;
  /** Width of the gap along the wall, kept under a tile so the wall frames it. */
  readonly width: number;
  readonly sill: number;
  readonly head: number;
  /** Whether people can walk through it, which is all a path-finder needs to know. */
  readonly passable: boolean;
};

export const openingSpecs: Readonly<Record<OpeningKind, OpeningSpec>> = {
  door: { label: "door", width: 0.62, sill: 0, head: 0.95, passable: true },
  window: { label: "window", width: 0.56, sill: 0.42, head: 0.92, passable: false },
};
