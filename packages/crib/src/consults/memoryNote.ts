import { limits } from "@cribbit/models";

/**
 * The note a critter keeps its memory in. Its id is the critter's own, so
 * the memory is found again wherever it was filed, and no critter keeps two.
 */
export const memoryNoteId = (critterId: string): string =>
  `memory-${critterId}`.slice(0, limits.id);
