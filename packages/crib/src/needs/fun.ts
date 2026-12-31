import type { FurnitureKind } from "@punktown/models";

import { furnitureSpecs } from "../furniture/catalogue";
import { hashOf } from "../hashOf";
import type { CritterNeeds } from "./needs";

/**
 * What a critter does for fun: plays with toys, watches the television,
 * plays pool, swims in the pool, watches the fish in a tank or peers into a
 * terrarium at the pieces for them, or, with none built, chases the flower
 * bed's butterflies or goes for a swim in the sea.
 */
export type Pastime =
  | "toys"
  | "telly"
  | "pool"
  | "swim"
  | "fish"
  | "terrarium"
  | "butterflies"
  | "sea";

/** What each piece for fun is played at for. */
export const pastimeAt: Partial<Readonly<Record<FurnitureKind, Pastime>>> = {
  "toy-chest": "toys",
  tv: "telly",
  "pool-table": "pool",
  "swimming-pool": "swim",
  fishbowl: "fish",
  "fish-tank": "fish",
  aquarium: "fish",
  "moss-jar": "terrarium",
  terrarium: "terrarium",
  vivarium: "terrarium",
};

/** What a critter having its fun is doing, in the HUD's words. */
export const pastimeWords: Readonly<Record<Pastime, string>> = {
  toys: "Playing with its toys",
  telly: "Watching the television",
  pool: "Playing pool",
  swim: "Swimming in the pool",
  fish: "Watching the fish",
  terrarium: "Peering into the terrarium",
  butterflies: "Chasing butterflies",
  sea: "Swimming in the sea",
};

/** The pieces for fun among `kinds`, each once, in the catalogue's order. */
const funKinds = (kinds: readonly FurnitureKind[]): FurnitureKind[] => {
  return [...new Set(kinds)].filter((kind) =>
    furnitureSpecs[kind].uses.some((use) => "need" in use && use.need === "fun"),
  );
};

/**
 * The pieces for fun among `kinds` that `critterId` goes to, its favourite
 * first. Each critter has its own favourites, from its id, so a household
 * with a television and a pool table doesn't all crowd round one of them.
 */
export const funOrder = (critterId: string, kinds: readonly FurnitureKind[]): FurnitureKind[] => {
  return funKinds(kinds)
    .map((kind) => ({ kind, liking: hashOf(`${critterId}:${kind}`) }))
    .sort((a, b) => a.liking - b.liking)
    .map(({ kind }) => kind);
};

/** What `critterId` does for fun out in the meadow, with nothing built for it: some swim, some chase butterflies. */
export const outdoorPastime = (critterId: string): Pastime => {
  return (hashOf(critterId) >> 3) % 2 === 0 ? "butterflies" : "sea";
};

/**
 * What `critterId` plays at in a crib of `kinds`: its favourite of the
 * pieces for fun there is, or what it does in the meadow.
 */
export const pastimeIn = (critterId: string, kinds: readonly FurnitureKind[]): Pastime => {
  const [favourite] = funOrder(critterId, kinds);

  return (favourite === undefined ? undefined : pastimeAt[favourite]) ?? outdoorPastime(critterId);
};

/**
 * What a critter seeing to its fun in a crib of `kinds` is doing, in the
 * HUD's words, or `null` when it isn't, so the web app and the terminal say
 * alike that it's watching the television rather than only that it's bored.
 */
export const funActivity = (
  critterId: string,
  needs: CritterNeeds,
  kinds: readonly FurnitureKind[],
): string | null => {
  return needs.tending === "fun" ? pastimeWords[pastimeIn(critterId, kinds)] : null;
};
