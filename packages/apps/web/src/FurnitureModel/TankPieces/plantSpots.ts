import type { PlantSpots } from "./AquaticPlants";

/** Where plants grow in a fishbowl: two spots for each place, either side of the goldfish's path. */
export const bowlSpots: PlantSpots = {
  back: [
    [-0.07, -0.06],
    [0.07, -0.07],
  ],
  middle: [
    [-0.08, 0],
    [0.08, 0.01],
  ],
  front: [
    [-0.05, 0.07],
    [0.06, 0.07],
  ],
  surface: [
    [-0.04, 0],
    [0.05, 0.03],
  ],
};

/** Where plants grow in a fish tank: either side of the castle and the air stone. */
export const tankSpots: PlantSpots = {
  back: [
    [-0.4, -0.12],
    [0.38, -0.12],
    [-0.28, -0.13],
    [-0.04, -0.13],
  ],
  middle: [
    [-0.3, 0],
    [0.37, 0.01],
    [-0.08, 0.03],
    [0.02, -0.06],
  ],
  front: [
    [-0.2, 0.12],
    [0.3, 0.12],
    [0.02, 0.13],
    [-0.38, 0.12],
  ],
  surface: [
    [-0.25, 0],
    [0.3, 0],
    [0, 0.05],
    [-0.4, 0.05],
  ],
};

/** Where plants grow in a long aquarium: round the coral, the chest and the rocks. */
export const aquariumSpots: PlantSpots = {
  back: [
    [-0.85, -0.17],
    [0.82, -0.17],
    [-0.05, -0.18],
    [0.35, -0.18],
    [-0.6, -0.19],
    [0.62, -0.19],
    [0.15, -0.19],
  ],
  middle: [
    [-0.82, 0],
    [0.8, 0],
    [-0.38, -0.02],
    [0.05, -0.05],
    [0.68, 0.06],
    [-0.6, 0.06],
    [0.4, -0.05],
  ],
  front: [
    [-0.45, 0.15],
    [0.6, 0.15],
    [0, 0.16],
    [-0.75, 0.15],
    [0.85, 0.15],
    [0.3, 0.17],
    [-0.25, 0.17],
  ],
  surface: [
    [-0.55, 0],
    [0.45, 0.02],
    [0, 0.05],
    [-0.85, 0.05],
    [0.8, 0],
    [0.2, -0.08],
    [-0.25, -0.05],
  ],
};
