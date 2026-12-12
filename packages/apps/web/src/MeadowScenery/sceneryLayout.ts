/**
 * Where the meadow's decorations sit. Kept as data so the scenery can be
 * rearranged, or checked against the buildable lot, without touching the meshes.
 */
type Vector3Tuple = readonly [number, number, number];

/**
 * The meadow's ground: a slab this wide along x and deep along z, centred on
 * the origin. All of it is the household's to build on, but for what the
 * meadow keeps for itself (`meadowFixtures`).
 */
export const meadowGround = { width: 28, depth: 20 } as const;

/** The pond behind the work yard: a flat lens of water, this wide and deep across. */
export const pond = { at: { x: 2.8, z: -5.3 }, radiusX: 2.8, radiusZ: 1.65, height: 0.14 } as const;

export const treePositions = [
  { x: -9, z: -6, scale: 0.9, color: "#8fb899" },
  { x: -8, z: -2, scale: 1.1, color: "#9bc5a4" },
  { x: -6, z: -7, scale: 0.75, color: "#a9c8a4" },
  { x: 8, z: -6, scale: 0.8, color: "#9bb9a2" },
  { x: 10, z: -3, scale: 1, color: "#83ad96" },
  { x: 8, z: 7, scale: 0.85, color: "#9ebf9f" },
  { x: 5, z: 8, scale: 1.1, color: "#8bb79a" },
  { x: -9, z: 6, scale: 0.8, color: "#9fc79f" },
  { x: -6, z: 8, scale: 1, color: "#88b297" },
  { x: -10, z: 2, scale: 0.7, color: "#a6c59e" },
  { x: 10, z: 4, scale: 0.75, color: "#8bad92" },
  { x: 3, z: -8, scale: 0.9, color: "#a2c39e" },
  { x: -3, z: -8, scale: 0.8, color: "#93b99a" },
  { x: -10, z: -4, scale: 0.7, color: "#aac7a2" },
];

export const flowerPositions = [
  { x: -4.5, z: 3.2, color: "#e98f9a" },
  { x: -3.8, z: 3.8, color: "#f1c96e" },
  { x: 4.1, z: 1.5, color: "#c992bd" },
  { x: 4.7, z: 1.9, color: "#f1c96e" },
  { x: -7, z: 1.2, color: "#e98f9a" },
  { x: 7, z: -1, color: "#c992bd" },
  { x: 5.2, z: 5.8, color: "#f1c96e" },
  { x: -4.2, z: -1.7, color: "#c992bd" },
];

export const grassPatches = [
  { x: -3.8, z: -2.4, width: 2.8, depth: 1.8, color: "#b9d39a" },
  { x: 2.7, z: 3.8, width: 2.1, depth: 1.4, color: "#9fc696" },
  { x: -7.5, z: 3.1, width: 1.9, depth: 1.3, color: "#c6dba3" },
  { x: 7.6, z: 0, width: 1.9, depth: 1.4, color: "#b7d19b" },
  { x: 0.8, z: -7.2, width: 2.2, depth: 1.25, color: "#c6dba3" },
  { x: -2.7, z: 6.2, width: 2, depth: 1.3, color: "#b5d09c" },
];

export const pathStones = [
  { x: -1.5, z: 1.6 },
  { x: -0.9, z: 2 },
  { x: -0.1, z: 2.2 },
  { x: 0.8, z: 2.1 },
  { x: 1.5, z: 1.6 },
  { x: 2.3, z: 0.9 },
  { x: 2.7, z: 0.1 },
];

export const hills: readonly { position: Vector3Tuple; scale: Vector3Tuple; color: string }[] = [
  { position: [-6.5, 0.6, -4.5], scale: [3.7, 1.3, 3], color: "#b1ce98" },
  { position: [6.8, 0.45, 3.7], scale: [2.8, 1.05, 2.5], color: "#bfd49b" },
  { position: [-7, 0.38, 4.7], scale: [2, 0.72, 1.8], color: "#a9c98f" },
];

/** Hand-drawn contour lines ringing the hills, like a map's elevation marks. */
export const contourRings: readonly {
  position: Vector3Tuple;
  stretch: number;
  radius: number;
  segments: number;
  color: string;
  opacity: number;
}[] = [
  {
    position: [-6.5, 1.04, -4.5],
    stretch: 1.2,
    radius: 2.5,
    segments: 64,
    color: "#68896d",
    opacity: 0.72,
  },
  {
    position: [-6.5, 0.62, -4.5],
    stretch: 1.2,
    radius: 2.1,
    segments: 56,
    color: "#eee2aa",
    opacity: 0.78,
  },
  {
    position: [6.8, 0.3, 3.7],
    stretch: 1.08,
    radius: 1.8,
    segments: 48,
    color: "#789673",
    opacity: 0.68,
  },
];
