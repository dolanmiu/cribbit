import { furnitureSpecs, type FurnitureUse, type NeedKind } from "@cribbit/crib";
import { type AgentActivity, costOf, isTreasure } from "@cribbit/models";

import type { PlacedFurniture } from "../../../furniture/footprint";
import { milestoneOf } from "../../../furniture/treasureWords";

/** One line on a piece's tag: what it says, and what it says it of. */
export type PieceFact = { readonly label: string; readonly value: string };

/** What a critter does at a piece for a need, and when. */
const forNeeds: Readonly<Record<NeedKind, string>> = {
  energy: "a nap, when a critter's tired",
  hunger: "a snack, when a critter's hungry",
  comfort: "curling up, when a critter wants comfort",
  hygiene: "a bath, when a critter needs a wash",
  fun: "play, when a critter's bored",
  social: "tea and a chat, when a critter's lonely",
};

/** What a critter does at a piece while its agent takes a step. */
const forSteps: Readonly<Record<AgentActivity, string>> = {
  reading: "reading, while its agent reads",
  writing: "writing, while its agent writes",
  searching: "rummaging, while its agent searches",
  running: "tinkering, while its agent runs a command",
  fetching: "posting, while its agent fetches from the web",
  thinking: "pondering, while its agent thinks",
};

const useWords = (use: FurnitureUse): string =>
  "need" in use ? forNeeds[use.need] : forSteps[use.activity];

/** "Pip", "Pip and Clover", "Pip, Clover and Bramble". */
const listed = (names: readonly string[]): string =>
  names.length <= 1 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;

/**
 * What a piece's tag says of it, as a shop's tag would: what critters use it
 * for, how many it seats and who's in it now, and what it's worth, or for a
 * treasure, what turned it up. A line with nothing to say is left off.
 */
export const pieceFacts = (piece: PlacedFurniture, users: readonly string[]): PieceFact[] => {
  const { uses, seats } = furnitureSpecs[piece.kind];
  const price = costOf(piece.kind);

  return [
    ...(uses.length === 0 ? [] : [{ label: "Good for", value: uses.map(useWords).join("; ") }]),
    ...(seats.length === 0
      ? []
      : [
          {
            label: "Room for",
            value: seats.length === 1 ? "1 critter" : `${seats.length} critters`,
          },
          { label: "Here now", value: users.length === 0 ? "Nobody" : listed(users) },
        ]),
    isTreasure(piece.kind)
      ? { label: "Found with", value: milestoneOf(piece.kind) }
      : { label: "Worth", value: `${price} acorns, all back if it's put away` },
  ];
};
