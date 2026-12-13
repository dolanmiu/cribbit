import { hashOf, type PetDoing, type StoredPet } from "@cribbit/crib";
import type { PetFoodKind, PetToyKind } from "@cribbit/models";

import { distance, type Vec2 } from "../building/geometry/vec2";
import { fixtureUnder } from "../building/lot/fixtures";
import { meadowLot } from "../building/lot/meadowLot";
import type { NavBlocker } from "../building/navigation/navBlockers";
import { towardYou } from "../critters/places/critterPlaces";
import { type FurnishedHome, isTaken } from "../critters/places/furnishedHome";

/** What a pet is doing once it gets where it's going. */
export type PetPose = "sit" | "eat" | "beg" | "play" | "nap";

/** Where a pet goes for what it's doing, which way it faces there, and what it has with it. */
export type PlacedPet = {
  readonly id: string;
  readonly spot: Vec2;
  readonly facing: number;
  readonly pose: PetPose;
  /** The bowl's food, while it eats. */
  readonly food: PetFoodKind | null;
  /** The toy it plays with. */
  readonly toy: PetToyKind | null;
};

/** How far apart the spots a pet might go are, and how many of the nearest it keeps to. */
const hauntStep = 0.9;
const mostHaunts = 16;

/** How much room a pet takes, about its middle, and how far it keeps from a wall. */
const petRoom = 0.3;
const wallRoom = 0.35;

/** The middle of the lawn, where a crib with no furniture yet has its pets about. */
const lawn: Vec2 = { x: -1.2, z: 4 };

/** How far `spot` is from the wall or edge `blocker`. */
const distanceTo = (spot: Vec2, { from, to }: NavBlocker): number => {
  const along = { x: to.x - from.x, z: to.z - from.z };
  const span = along.x ** 2 + along.z ** 2;
  const t =
    span === 0
      ? 0
      : Math.max(
          0,
          Math.min(1, ((spot.x - from.x) * along.x + (spot.z - from.z) * along.z) / span),
        );

  return distance(spot, { x: from.x + along.x * t, z: from.z + along.z * t });
};

/**
 * The spots a pet goes about between, nearest the heart of the home (the
 * middle of its furniture, or the lawn before there is any): open ground off
 * the meadow's own fixtures, clear of furniture and walls, so a pet never sits
 * in the pond or on a desk. Everyone works out the same spots from the same
 * crib, so every player sees a pet in the same place.
 */
export const petHaunts = (home: FurnishedHome, blockers: readonly NavBlocker[]): Vec2[] => {
  const pieces = home.pieces;
  const heart =
    pieces.length === 0
      ? lawn
      : {
          x: pieces.reduce((sum, { at }) => sum + at.x, 0) / pieces.length,
          z: pieces.reduce((sum, { at }) => sum + at.z, 0) / pieces.length,
        };
  const columns = Math.floor((meadowLot.maxX - meadowLot.minX) / hauntStep);
  const rows = Math.floor((meadowLot.maxZ - meadowLot.minZ) / hauntStep);
  const grid = Array.from({ length: columns * rows }, (_, index) => ({
    x: meadowLot.minX + hauntStep * (1 + (index % columns)),
    z: meadowLot.minZ + hauntStep * (1 + Math.floor(index / columns)),
  }));
  const open = grid.filter(
    (spot) =>
      spot.x < meadowLot.maxX &&
      spot.z < meadowLot.maxZ &&
      fixtureUnder(
        {
          minX: spot.x - petRoom,
          maxX: spot.x + petRoom,
          minZ: spot.z - petRoom,
          maxZ: spot.z + petRoom,
        },
        meadowLot.fixtures,
      ) === null &&
      !isTaken(home, spot) &&
      blockers.every((blocker) => distanceTo(spot, blocker) > wallRoom),
  );

  return open
    .sort((a, b) => distance(a, heart) - distance(b, heart) || a.x - b.x || a.z - b.z)
    .slice(0, mostHaunts);
};

/** The haunt numbered `index`, among however many there are, or the lawn with none. */
const hauntAt = (haunts: readonly Vec2[], index: number): Vec2 => {
  return haunts.length === 0 ? lawn : haunts[index % haunts.length];
};

/**
 * One of five ways to face from a hash, all within a third of a turn of
 * you, so a pet faces about rather than all one way, but never shows you
 * only its back, and what it plays with stays in view.
 */
const facingFrom = (hash: number): number => {
  return towardYou + (((hash % 5) - 2) * Math.PI) / 6;
};

/**
 * Where each of the crib's `pets` is for what it's doing at `minute`, in the
 * crib's order: at its bowl, by the haunt nearest the home's heart for the
 * first pet, the next for the second, to eat or to wait for food; at a haunt
 * of the game's own to play; at a bed of its own to nap; and otherwise at
 * the haunt it has pottered to. Pets sharing a haunt sit a little apart.
 */
export const petPlaces = (
  pets: readonly StoredPet[],
  doings: readonly PetDoing[],
  haunts: readonly Vec2[],
  minute: number,
): PlacedPet[] => {
  return pets.map((pet, slot) => {
    const doing = doings[slot];
    const at = (index: number): Vec2 => {
      const haunt = hauntAt(haunts, index);
      const nudge = (slot % 3) * 0.25;

      return { x: haunt.x + nudge, z: haunt.z + nudge };
    };
    const placed = { id: pet.id, food: null, toy: null };

    switch (doing.kind) {
      case "eating":
      case "waiting": {
        // Turned to you, so you see its face over its bowl.
        return {
          ...placed,
          spot: at(slot),
          facing: towardYou,
          pose: doing.kind === "eating" ? "eat" : "beg",
          food: doing.kind === "eating" ? doing.food : null,
        };
      }
      case "playing": {
        const game = hashOf(`${pet.id}:game:${minute - doing.since}`);

        return {
          ...placed,
          spot: at(game),
          facing: facingFrom(game),
          pose: "play",
          toy: doing.toy,
        };
      }
      case "napping": {
        const bed = hashOf(`${pet.id}:bed`);

        return { ...placed, spot: at(bed), facing: facingFrom(bed), pose: "nap" };
      }
      case "pottering": {
        return { ...placed, spot: at(doing.haunt), facing: facingFrom(doing.haunt), pose: "sit" };
      }
    }
  });
};
