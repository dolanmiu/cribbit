import type { AgentErrand, FurnitureKind } from "@punktown/models";

import type { StoredMeal } from "../food/meal";
import { mealActivity } from "../food/mealWords";
import { bathStageAt, orderedPieceAt, type StoredOrder } from "../orders/order";
import { bathWords, type WashPlace, washPlaceIn } from "./bathing";
import { pastimeAt, pastimeIn, pastimeWords } from "./fun";
import { type CritterNeeds, needSpecs } from "./needs";

/** A critter as saying what it's doing takes it: its agent's tool, its meal, and where someone sent it. */
export type Doer = {
  readonly id: string;
  readonly meal: StoredMeal | null;
  readonly order: StoredOrder | null;
  /** The tool its agent is using away from its desk, if any. */
  readonly errand?: AgentErrand | null;
};

/** A piece standing in the crib, as saying what a critter does at it takes it. */
export type PieceOfKind = { readonly id: string; readonly kind: FurnitureKind };

/** What each piece for washing in is, as a place to wash. */
const washPlaceAt: Partial<Readonly<Record<FurnitureKind, WashPlace>>> = {
  shower: "shower",
  bathtub: "bath",
};

/**
 * What `critter` is doing at `minute`, with its needs as they stand, in the
 * HUD's words, or `null` when it's doing nothing more particular than the
 * need it's seeing to, or its work. Using a tool of its agent's says which.
 * A meal says what step it's at, a wash
 * where it washes, and fun what it plays at, at the piece someone sent it to
 * or the one it would choose among `furniture`; a critter sent to nap or to
 * sit says so. The web app's card and the terminal say the same.
 */
export const activityOf = (
  critter: Doer,
  needs: CritterNeeds,
  minute: number,
  furniture: readonly PieceOfKind[],
): string | null => {
  const { errand = null } = critter;

  if (errand !== null && !errand.over) {
    return errand.tool;
  }

  const meal = mealActivity(critter.meal, minute);

  if (meal !== null) {
    return meal;
  }

  const kinds = furniture.map(({ kind }) => kind);
  const sentTo = orderedPieceAt(critter.order, minute);
  const kind = furniture.find(({ id }) => id === sentTo)?.kind;
  const stage = bathStageAt(needs, critter.order, minute);

  if (stage !== null) {
    const place = kind === undefined ? undefined : washPlaceAt[kind];

    return bathWords(stage, place ?? washPlaceIn(critter.id, kinds), kinds);
  }

  if (needs.tending === "fun") {
    const pastime = kind === undefined ? undefined : pastimeAt[kind];

    return pastimeWords[pastime ?? pastimeIn(critter.id, kinds)];
  }

  return kind === undefined || needs.tending === null ? null : needSpecs[needs.tending].activity;
};
