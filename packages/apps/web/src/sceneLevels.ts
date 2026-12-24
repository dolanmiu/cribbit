/**
 * Heights for things laid flat on the meadow. Each floats just above the
 * grass, and above the one before, so none is swallowed.
 */
export const sceneLevels = {
  /** The sea, well below the top of the land's quays. */
  sea: -1.05,
  ground: 0,
  /** The top of the paved walk along the water's edge. */
  quay: 0.012,
  /** The lot's pale pad, shown while building or furnishing. */
  pad: 0.03,
  /** Paths, over the pad so building never tints them either. */
  paving: 0.036,
  /** Room floors, over the pad so building never tints them. */
  floor: 0.04,
  /** Rooms inside rooms are lifted this much per layer, so their floors never flicker. */
  floorStep: 0.002,
  marker: 0.07,
  /** Where furniture stands: on any floor, so a rug laid indoors isn't swallowed by it. */
  furniture: 0.05,
} as const;
