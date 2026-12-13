import type { PetPose } from "../../../pets/petPlaces";

/**
 * How a pet holds itself at a moment, about a pivot at its hindquarters:
 * how high it is off the ground, how far its front tips up (sitting) or down
 * (eating), how far it rolls onto its side to sleep, how its tail swings, and
 * how it breathes.
 */
export type PetPosture = {
  readonly lift: number;
  readonly pitch: number;
  readonly roll: number;
  readonly tail: number;
  readonly breath: number;
};

/** Standing square on all fours, as a pet is under reduced motion while it walks. */
const standing: PetPosture = { lift: 0, pitch: 0, roll: 0, tail: 0, breath: 1 };

/** How a pet's tail swings for each pose: how fast, and how far. */
const wags: Readonly<Record<PetPose | "walk", { readonly speed: number; readonly reach: number }>> =
  {
    walk: { speed: 8, reach: 0.3 },
    sit: { speed: 2, reach: 0.25 },
    beg: { speed: 14, reach: 0.5 },
    eat: { speed: 6, reach: 0.3 },
    play: { speed: 12, reach: 0.5 },
    nap: { speed: 0, reach: 0 },
  };

/** How far a pet's front tips, rolls and lifts for each pose, held still. */
const holds: Readonly<Record<PetPose | "walk", Pick<PetPosture, "pitch" | "roll" | "lift">>> = {
  walk: { pitch: 0, roll: 0, lift: 0 },
  sit: { pitch: -0.42, roll: 0, lift: 0.02 },
  beg: { pitch: -0.5, roll: 0, lift: 0.03 },
  eat: { pitch: 0.2, roll: 0, lift: 0 },
  play: { pitch: -0.15, roll: 0, lift: 0 },
  nap: { pitch: 0, roll: 1.25, lift: 0.06 },
};

/**
 * A pet's posture `seconds` into `pose` (or walking), from a `phase` of its
 * own so two pets never move in step. Held `still`, it keeps the pose without
 * moving in it.
 */
export const petPostureAt = (
  pose: PetPose | "walk",
  seconds: number,
  phase: number,
  still: boolean,
): PetPosture => {
  const hold = holds[pose];

  if (still) {
    return { ...standing, ...hold };
  }

  const t = seconds + phase;
  const { speed, reach } = wags[pose];
  const moves: Readonly<Record<PetPose | "walk", Partial<PetPosture>>> = {
    walk: { lift: Math.abs(Math.sin(t * 14)) * 0.025 },
    sit: {},
    beg: { lift: hold.lift + Math.abs(Math.sin(t * 3)) * 0.02 },
    eat: { pitch: hold.pitch + Math.sin(t * 7) * 0.05 },
    play: {
      lift: Math.abs(Math.sin(t * 5)) * 0.12,
      pitch: hold.pitch - Math.sin(t * 5) * 0.25,
    },
    nap: { breath: 1 + Math.sin(t * 1.5) * 0.025 },
  };

  return { ...standing, ...hold, tail: Math.sin(t * speed) * reach, ...moves[pose] };
};
