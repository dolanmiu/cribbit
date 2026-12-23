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
  { x: -9, z: -6, scale: 0.9, color: "#7fb65a" },
  { x: -8, z: -2, scale: 1.1, color: "#93c25c" },
  { x: -6, z: -7, scale: 0.75, color: "#a6c95f" },
  { x: 8, z: -6, scale: 0.8, color: "#6fae62" },
  { x: 10, z: -3, scale: 1, color: "#5fa267" },
  { x: 8, z: 7, scale: 0.85, color: "#86bb58" },
  { x: 5, z: 8, scale: 1.1, color: "#5a9c66" },
  { x: -9, z: 6, scale: 0.8, color: "#98c55c" },
  { x: -6, z: 8, scale: 1, color: "#6aa85e" },
  { x: -10, z: 2, scale: 0.7, color: "#a2c65a" },
  { x: 10, z: 4, scale: 0.75, color: "#62a468" },
  { x: 3, z: -8, scale: 0.9, color: "#8cbd5b" },
  { x: -3, z: -8, scale: 0.8, color: "#74b060" },
  { x: -10, z: -4, scale: 0.7, color: "#9ac860" },
];

export const flowerPositions = [
  { x: -4.5, z: 3.2, color: "#ef5a62" },
  { x: -3.8, z: 3.8, color: "#f8cf55" },
  { x: 4.1, z: 1.5, color: "#8f7fd6" },
  { x: 4.7, z: 1.9, color: "#f8cf55" },
  { x: -7, z: 1.2, color: "#ef5a62" },
  { x: 7, z: -1, color: "#8f7fd6" },
  { x: 5.2, z: 5.8, color: "#f8cf55" },
  { x: -4.2, z: -1.7, color: "#8f7fd6" },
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

/**
 * The hills, each a dome this big (`scale`) sunk partway into the ground at
 * `position`. They're drawn as terraces cut into that dome.
 */
export const hills: readonly { position: Vector3Tuple; scale: Vector3Tuple; color: string }[] = [
  { position: [-6.5, 0.6, -4.5], scale: [3.7, 1.3, 3], color: "#a9c76a" },
  { position: [6.8, 0.45, 3.7], scale: [2.8, 1.05, 2.5], color: "#b3cd70" },
  { position: [-7, 0.38, 4.7], scale: [2, 0.72, 1.8], color: "#a2c468" },
];

/** Clipped shrubs on the hills' terraces, each on whichever terrace is under it. */
export const shrubs = [
  { x: -4.6, z: -3.2, size: 0.3, color: "#6fae62" },
  { x: -4.1, z: -3.7, size: 0.22, color: "#93c25c" },
  { x: -7.9, z: -2.9, size: 0.26, color: "#86bb58" },
  { x: -5.9, z: -4.5, size: 0.26, color: "#5fa267" },
  { x: -7.4, z: -6, size: 0.34, color: "#74b060" },
  { x: 8.3, z: 4.7, size: 0.28, color: "#6aa85e" },
  { x: 5.4, z: 4.9, size: 0.24, color: "#98c55c" },
  { x: 5.6, z: 2.6, size: 0.3, color: "#5fa267" },
  { x: -6.1, z: 5.4, size: 0.24, color: "#74b060" },
  { x: -7.5, z: 4.1, size: 0.26, color: "#93c25c" },
];

/** The quay round the meadow: a stone path this wide outside the lot, rounded at its corners. */
export const quay = { width: 1, corner: 1.4 } as const;

/** Where gulls perch, on the quay and the hills, and which way each faces. */
export const gullPerches = [
  { x: 14.5, z: 6.4, facing: 0.7 },
  { x: 14.45, z: 5.7, facing: 2.3 },
  { x: 14.6, z: -5.2, facing: 1.2 },
  { x: -3.4, z: 10.5, facing: 0.2 },
  { x: -9.6, z: 10.45, facing: -0.6 },
  { x: -10.3, z: 10.6, facing: 1 },
  { x: -6.4, z: -4.1, facing: 0.9 },
];

/**
 * The raised bed beyond the work yard where finished work blooms. It lies off
 * the lot and the ground critters walk, so nothing is built or walked through
 * it, and in view of the camera's first look at the meadow.
 */
export const gardenBed = { minX: 8.4, maxX: 9.6, minZ: -1.8, maxZ: 1.8 } as const;
