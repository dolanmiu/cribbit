import {
  type BathroomStep,
  furnitureSpecs,
  type FurnitureUse,
  type Keeping,
  type KitchenStep,
  type NeedKind,
} from "@punktown/crib";
import type { PlacedFurniture } from "@punktown/crib/ground";
import { costOf, type FurnitureKind, isTreasure } from "@punktown/models";

import { milestoneOf } from "../../../furniture/treasureWords";

/** One line on a piece's tag: what it says, and what it says it of. */
export type PieceFact = { readonly label: string; readonly value: string };

/** What a critter does at a piece for a need, and when. */
const forNeeds: Readonly<Record<NeedKind, string>> = {
  energy: "a nap, when a critter's tired",
  hunger: "a snack, when a critter's hungry",
  comfort: "curling up, when a critter wants comfort",
  hygiene: "a wash, when a critter's grubby",
  fun: "play, when a critter's bored",
  social: "tea and a chat, when a critter's lonely",
};

/** What a critter does for fun at a piece for it, where it's more than play. */
const forFun: Partial<Readonly<Record<FurnitureKind, string>>> = {
  tv: "a cartoon from the sofa, when a critter's bored",
  "pool-table": "a game of pool, when a critter's bored",
  "swimming-pool": "a swim, when a critter's bored",
  fishbowl: "watching the goldfish, when a critter's bored",
  "fish-tank": "watching the fish, when a critter's bored",
  aquarium: "watching the fish, when a critter's bored",
  "moss-jar": "spotting the ladybird, when a critter's bored",
  terrarium: "watching the snail, when a critter's bored",
  vivarium: "watching the gecko, when a critter's bored",
};

/** What a critter does at a piece as it makes a meal. */
const forKitchen: Readonly<Record<KitchenStep, string>> = {
  fetch: "taking out what goes in a meal",
  chop: "chopping, as a critter makes a meal",
  mix: "mixing batters and doughs, and blending",
  hob: "frying, boiling and simmering",
  oven: "baking and roasting",
  microwave: "warming things up quickly",
  serve: "plating up, and eating standing up",
  dine: "a meal sat down together, and a chat",
  wash: "washing up after a meal",
};

/** What a critter does at a piece as it washes. */
const forBathroom: Readonly<Record<BathroomStep, string>> = {
  shower: "a quick hot shower, when a critter's grubby",
  bath: "a long bubble bath, when a critter's grubby",
  dry: "drying off after a wash",
  teeth: "brushing teeth after a wash",
};

/** How a piece that keeps groceries keeps them. */
const keptHow: Readonly<Record<Keeping, string>> = {
  chilled: "kept cold",
  frozen: "kept frozen",
  dry: "on its shelves",
};

const useWords = (kind: FurnitureKind, use: FurnitureUse): string => {
  if ("need" in use) {
    return (use.need === "fun" ? forFun[kind] : undefined) ?? forNeeds[use.need];
  }

  if ("bathroom" in use) {
    return forBathroom[use.bathroom];
  }

  return forKitchen[use.kitchen];
};

/** "Pip", "Pip and Clover", "Pip, Clover and Bramble". */
const listed = (names: readonly string[]): string =>
  names.length <= 1 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;

/**
 * What a piece's tag says of it, as a shop's tag would: what critters use it
 * for, whose tools they use there, how many it seats and who's in it now, how much food it keeps, and
 * what it's worth, or for a treasure, what turned it up. A line with nothing
 * to say is left off, and so is room for critters at a piece they only take
 * food out of.
 */
export const pieceFacts = (piece: PlacedFurniture, users: readonly string[]): PieceFact[] => {
  const { uses, seats, holds, tools } = furnitureSpecs[piece.kind];
  const isForSomeone = uses.length > 0 || tools !== undefined;
  const price = costOf(piece.kind);

  return [
    ...(uses.length === 0
      ? []
      : [{ label: "Good for", value: uses.map((use) => useWords(piece.kind, use)).join("; ") }]),
    ...(tools === undefined ? [] : [{ label: "Plugins", value: `For ${tools}` }]),
    ...(holds === undefined
      ? []
      : [{ label: "Keeps", value: `Up to ${holds.room} groceries, ${keptHow[holds.keeping]}` }]),
    ...(!isForSomeone || seats.length === 0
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
