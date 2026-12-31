import type { TreasureKind } from "@punktown/models";

import type { FurnitureSpec } from "./catalogue";

/** A small ornament critters walk round, which shows and keeps nothing. */
const ornament = (name: string, blurb: string, width: number, depth: number): FurnitureSpec => ({
  name,
  blurb,
  aisle: "treasures",
  width,
  depth,
  blocks: "all sides",
  uses: [],
  seats: [],
  hooks: [],
});

/**
 * The treasures a crib finds, as the catalogue lists them. They are garden
 * ornaments, for looking at rather than using, so the household's work is
 * what fills a crib with them rather than its acorns. What turns each up is
 * `treasureFinds` in `@punktown/models`, which the rules check.
 */
export const treasureSpecs: Readonly<Record<TreasureKind, FurnitureSpec>> = {
  "watering-can": ornament(
    "Watering can",
    "A little terracotta watering can, for the first task done",
    0.45,
    0.3,
  ),
  "garden-gnome": ornament(
    "Garden gnome",
    "A gnome in a pointed hat, keeping an eye on things",
    0.3,
    0.3,
  ),
  sundial: ornament(
    "Sundial",
    "A stone sundial for a household that has put in the hours",
    0.5,
    0.5,
  ),
  spyglass: ornament(
    "Spyglass",
    "A brass spyglass on a stand, for the first work looked over",
    0.4,
    0.4,
  ),
  "bird-bath": ornament("Bird bath", "A stone bird bath, with a bird come to splash", 0.5, 0.5),
  "stone-lantern": ornament(
    "Stone lantern",
    "A stone lantern that glows through the night",
    0.35,
    0.35,
  ),
};
