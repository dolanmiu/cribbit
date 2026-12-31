import { type TallyKind, treasureFinds, type TreasureKind, treasureKinds } from "@punktown/models";

/**
 * A crib's tallies as last heard, and whether they are stored yet. A crib that
 * has counted nothing has none stored and stands at none of each; its first
 * count writes them whole rather than moving a count that isn't there.
 */
export type Tallies = {
  readonly done: number;
  readonly lookedOver: number;
  /** What was counted last, so whoever sees a treasure turn up knows whose work found it. */
  readonly last: { readonly kind: TallyKind; readonly taskId: string } | null;
  readonly stored: boolean;
};

/** A crib's tallies before it has counted anything. */
export const startingTallies: Tallies = { done: 0, lookedOver: 0, last: null, stored: false };

/** How far a crib has got towards a treasure, up to the milestone that turns it up. */
export type TreasureProgress = {
  readonly counted: number;
  readonly reach: number;
};

export const treasureProgress = (tallies: Tallies, kind: TreasureKind): TreasureProgress => {
  const { tally, reach } = treasureFinds[kind];

  return { counted: Math.min(tallies[tally], reach), reach };
};

/** Whether the crib has found a treasure, so it may place it. */
export const hasFound = (tallies: Tallies, kind: TreasureKind): boolean => {
  const { counted, reach } = treasureProgress(tallies, kind);

  return counted >= reach;
};

/** Every treasure the crib has found, in the catalogue's order. */
export const foundTreasures = (tallies: Tallies): TreasureKind[] => {
  return treasureKinds.filter((kind) => hasFound(tallies, kind));
};

/**
 * The treasures `after` has found that `before` hadn't, so whoever watches the
 * tallies move can say what just turned up, once, as it does.
 */
export const newlyFound = (before: Tallies, after: Tallies): TreasureKind[] => {
  return treasureKinds.filter((kind) => hasFound(after, kind) && !hasFound(before, kind));
};
