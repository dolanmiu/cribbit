import type { FurnitureKind } from "@cribbit/models";

import { type BathroomStep, furnitureSpecs } from "../furniture/catalogue";
import { hashOf } from "../hashOf";
import { type CritterNeeds, needSpecs, tendUntil } from "./needs";

/**
 * The steps of a critter's wash, in order: washing, drying off, then
 * brushing its teeth.
 */
export type BathStage = "wash" | "dry" | "teeth";

/** Where a critter washes: in a shower or a bath, or with neither, in the pond. */
export type WashPlace = "shower" | "bath" | "pond";

/** How many meadow minutes drying off and brushing teeth each take, at the end of a wash. */
export const bathStageMinutes = { dry: 5, teeth: 4 } as const;

const refillPerMinute = needSpecs.hygiene.refillPerHour / 60;

/** Hygiene comes back at a steady pace, so the last minutes of a wash are the last points of it. */
const teethFrom = tendUntil - bathStageMinutes.teeth * refillPerMinute;
const dryFrom = teethFrom - bathStageMinutes.dry * refillPerMinute;

/**
 * Which step of its wash a critter seeing to its hygiene is at, or `null`
 * when it isn't washing. It follows from how clean it has got alone, since
 * hygiene comes back at a steady pace: nothing more is kept, and every player
 * replaying the same needs sees the same step.
 */
export const bathStageOf = (needs: CritterNeeds): BathStage | null => {
  if (needs.tending !== "hygiene") {
    return null;
  }

  const level = needs.levels.hygiene;

  if (level >= teethFrom) {
    return "teeth";
  }

  return level >= dryFrom ? "dry" : "wash";
};

/**
 * Whether a critter would rather a shower or a bath, first, by the critter:
 * each has its own taste, and keeps it, so a household with both has some
 * that shower and some that soak.
 */
export const washOrder = (critterId: string): readonly ["shower", "bath"] | ["bath", "shower"] => {
  // A bit from the middle of the hash: its lowest follows only how many odd letters a name has.
  return ((hashOf(critterId) >>> 5) & 1) === 0 ? ["shower", "bath"] : ["bath", "shower"];
};

/** Whether any of `kinds` is for `step` of a wash. */
const hasStep = (kinds: readonly FurnitureKind[], step: BathroomStep): boolean => {
  return kinds.some((kind) =>
    furnitureSpecs[kind].uses.some((use) => "bathroom" in use && use.bathroom === step),
  );
};

/** Whether any of `kinds` will do to brush teeth at: a basin, or else the kitchen sink. */
const hasBasin = (kinds: readonly FurnitureKind[]): boolean => {
  return (
    hasStep(kinds, "teeth") ||
    kinds.some((kind) =>
      furnitureSpecs[kind].uses.some((use) => "kitchen" in use && use.kitchen === "wash"),
    )
  );
};

/** Where `critterId` washes in a crib of `kinds`: what it would rather, what there is, or the pond. */
export const washPlaceIn = (critterId: string, kinds: readonly FurnitureKind[]): WashPlace => {
  return washOrder(critterId).find((place) => hasStep(kinds, place)) ?? "pond";
};

const washWords: Readonly<Record<WashPlace, string>> = {
  shower: "Taking a shower",
  bath: "Having a bubble bath",
  pond: needSpecs.hygiene.activity,
};

/**
 * What a critter at `stage` of its wash, washing at `place`, is doing in a
 * crib of `kinds`, in the HUD's words. With no basin or sink it dries off a
 * little longer instead of brushing its teeth.
 */
export const bathWords = (
  stage: BathStage,
  place: WashPlace,
  kinds: readonly FurnitureKind[],
): string => {
  if (stage === "wash") {
    return washWords[place];
  }

  return stage === "teeth" && hasBasin(kinds) ? "Brushing its teeth" : "Drying off with a towel";
};

/**
 * What a critter seeing to its hygiene in a crib of `kinds` is doing, in the
 * HUD's words, or `null` when it isn't, so the web app and the terminal say
 * alike that it's in the bath rather than in the pond.
 */
export const bathActivity = (
  critterId: string,
  needs: CritterNeeds,
  kinds: readonly FurnitureKind[],
): string | null => {
  const stage = bathStageOf(needs);

  return stage === null ? null : bathWords(stage, washPlaceIn(critterId, kinds), kinds);
};
