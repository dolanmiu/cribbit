import type { TallyKind } from "./tally";

/**
 * Every treasure there is, by the furniture `kind` it is placed as. A
 * treasure is never bought: the crib finds it when one of its tallies reaches
 * a milestone, and it goes down free, one of each, so a collection says what
 * a household has been through rather than what it could afford.
 */
export const treasureKinds = [
  "watering-can",
  "garden-gnome",
  "sundial",
  "spyglass",
  "bird-bath",
  "stone-lantern",
] as const;

export type TreasureKind = (typeof treasureKinds)[number];

/** How far a tally has to reach for a treasure to turn up. */
export type TreasureFind = {
  readonly tally: TallyKind;
  readonly reach: number;
};

/**
 * What turns up each treasure. They live beside the kinds, not in the
 * catalogue, so the rules can check a treasure was found before it is placed.
 * The first of each comes early, so a new household finds one in its first
 * few minutes; the rest mark a crib that has been lived in.
 */
export const treasureFinds: Readonly<Record<TreasureKind, TreasureFind>> = {
  "watering-can": { tally: "done", reach: 1 },
  "garden-gnome": { tally: "done", reach: 10 },
  sundial: { tally: "done", reach: 50 },
  spyglass: { tally: "lookedOver", reach: 1 },
  "bird-bath": { tally: "lookedOver", reach: 10 },
  "stone-lantern": { tally: "lookedOver", reach: 50 },
};

/** Whether a piece is a treasure, found rather than bought. */
export const isTreasure = (kind: string): kind is TreasureKind => {
  return (treasureKinds as readonly string[]).includes(kind);
};
