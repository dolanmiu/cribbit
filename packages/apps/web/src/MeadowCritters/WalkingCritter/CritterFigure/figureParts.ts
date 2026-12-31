import type { CritterSpecies } from "@punktown/models";

/**
 * Where the parts of each species' figure are, by height: the middle of its
 * body, the middle and top of its head (under the ears), and its mouth, with
 * how far forward that is. A towel then sits on its head and a toothbrush at
 * its mouth whichever it is, and the blur over a critter in the bath covers
 * its body rather than its face.
 */
export type FigureParts = {
  readonly body: number;
  readonly head: number;
  /** How wide its head is, side to side. */
  readonly width: number;
  readonly top: number;
  readonly mouth: number;
  readonly front: number;
};

export const figureParts: Readonly<Record<CritterSpecies, FigureParts>> = {
  frog: { body: 0.27, head: 0.56, width: 0.63, top: 0.81, mouth: 0.47, front: 0.31 },
  rabbit: { body: 0.31, head: 0.65, width: 0.54, top: 0.92, mouth: 0.56, front: 0.32 },
  bear: { body: 0.36, head: 0.78, width: 0.58, top: 1.07, mouth: 0.7, front: 0.39 },
};
