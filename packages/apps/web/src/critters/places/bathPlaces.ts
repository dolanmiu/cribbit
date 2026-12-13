import { type BathroomStep, type BathStage, type FurnitureUse, washOrder } from "@cribbit/crib";

import type { Pose } from "../walking/poses";
import type { WorldSeat } from "./furnishedHome";

/** Takes the first free seat at a piece used for something `fits`, as `critterPlaces` hands them out. */
export type TakeSeat = (fits: (use: FurnitureUse) => boolean) => WorldSeat | null;

/** A piece a critter can wash at: one of the bathroom's, or the kitchen sink to brush its teeth at. */
type WashingPiece = BathroomStep | "sink";

/** Whether a use is for each washing piece. */
const fitsFor: Readonly<Record<WashingPiece, (use: FurnitureUse) => boolean>> = {
  shower: (use) => "bathroom" in use && use.bathroom === "shower",
  bath: (use) => "bathroom" in use && use.bathroom === "bath",
  dry: (use) => "bathroom" in use && use.bathroom === "dry",
  teeth: (use) => "bathroom" in use && use.bathroom === "teeth",
  sink: (use) => "kitchen" in use && use.kitchen === "wash",
};

/** What a critter washing does at each piece: showers, soaks, dries off, or brushes its teeth. */
const washPoses: Readonly<Record<WashingPiece, Pose>> = {
  shower: "shower",
  bath: "soak",
  dry: "dry",
  teeth: "brush",
  sink: "brush",
};

/**
 * Where `critterId` goes for each stage of its wash, best first: the shower
 * or the bath, whichever it would rather; the towel rail, or else wherever it
 * washed; and the basin, or else the kitchen sink, or else the towel rail
 * again for a longer rub down.
 */
const piecesFor = (critterId: string, stage: BathStage): readonly WashingPiece[] => {
  const washes = washOrder(critterId);

  return {
    wash: washes,
    dry: ["dry", ...washes] as const,
    teeth: ["teeth", "sink", "dry", ...washes] as const,
  }[stage];
};

/** What a critter does at the pond for each stage, with nowhere at home free: splashes, then dries off. */
export const pondPoses: Readonly<Record<BathStage, Pose>> = {
  wash: "splash",
  dry: "dry",
  teeth: "dry",
};

/**
 * The first free seat for `stage` of `critterId`'s wash, and what it does
 * there, or `null` with nowhere free, when it goes to the pond instead. Only
 * washing itself is done in the water: a critter that dries off where it
 * washed, with no towel rail, does it with a towel.
 */
export const takeBathSeat = (
  takeSeat: TakeSeat,
  critterId: string,
  stage: BathStage,
): { readonly seat: WorldSeat; readonly pose: Pose } | null => {
  for (const piece of piecesFor(critterId, stage)) {
    const seat = takeSeat(fitsFor[piece]);

    if (seat !== null) {
      const brushing = washPoses[piece] === "brush";

      return { seat, pose: stage === "wash" || brushing ? washPoses[piece] : "dry" };
    }
  }

  return null;
};
