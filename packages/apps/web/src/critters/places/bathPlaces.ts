import { type BathroomStep, type BathStage, type FurnitureUse, washOrder } from "@cribbit/crib";

import type { Pose } from "../walking/poses";
import { type TakeSeat, usedFor, type WorldSeat } from "./furnishedHome";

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

/** The pieces a critter can be sent to wash in. */
const washesIn = ["shower", "bath"] as const;

/**
 * The first free seat for `stage` of `critterId`'s wash, and what it does
 * there, or `null` with nowhere free, when it goes to the pond instead. Only
 * washing itself is done in the water: a critter that dries off where it
 * washed, with no towel rail, does it with a towel. One someone sent to a
 * shower or a bath, `sentTo`, washes there if it's free, whichever it would
 * rather.
 */
export const takeBathSeat = (
  takeSeat: TakeSeat,
  critterId: string,
  stage: BathStage,
  sentTo: string | null = null,
): { readonly seat: WorldSeat; readonly pose: Pose } | null => {
  const sent =
    stage === "wash" && sentTo !== null
      ? takeSeat(
          (seat) =>
            seat.furnitureId === sentTo && washesIn.some((piece) => seat.uses.some(fitsFor[piece])),
        )
      : null;

  if (sent !== null) {
    const piece = washesIn.find((washes) => sent.uses.some(fitsFor[washes])) ?? "bath";

    return { seat: sent, pose: washPoses[piece] };
  }

  for (const piece of piecesFor(critterId, stage)) {
    const seat = takeSeat(usedFor(fitsFor[piece]));

    if (seat !== null) {
      const brushing = washPoses[piece] === "brush";

      return { seat, pose: stage === "wash" || brushing ? washPoses[piece] : "dry" };
    }
  }

  return null;
};
