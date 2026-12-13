import type { CritterSpecies } from "@cribbit/models";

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
  frog: { body: 0.26, head: 0.56, width: 0.72, top: 0.81, mouth: 0.47, front: 0.34 },
  rabbit: { body: 0.3, head: 0.65, width: 0.58, top: 0.94, mouth: 0.56, front: 0.36 },
  bear: { body: 0.34, head: 0.78, width: 0.64, top: 1.1, mouth: 0.7, front: 0.42 },
};
