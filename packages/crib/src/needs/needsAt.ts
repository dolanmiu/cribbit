import type { AgentStatus, StoredNeeds } from "@punktown/models";

import { mealStageAt, type StoredMeal } from "../food/meal";
import { orderedNeedAt, type StoredOrder } from "../orders/order";
import type { CritterNeeds } from "./needs";
import { type Breaks, breaksOf, passMinute } from "./passMinute";

/**
 * A critter's needs at `minute`, lived through minute by minute from where they
 * were stored, through `meal` if it made one and `order` if someone sent it
 * somewhere. The simulation is deterministic, so every player who replays the
 * same snapshot to the same minute sees the same needs.
 */
export const needsAt = (
  stored: StoredNeeds,
  status: AgentStatus,
  minute: number,
  breaks: Breaks,
  meal: StoredMeal | null = null,
  order: StoredOrder | null = null,
): CritterNeeds => {
  let needs: CritterNeeds = { levels: stored.levels, tending: stored.tending };

  for (let at = stored.minute; at < minute; at += 1) {
    needs = passMinute(needs, status, breaks, mealStageAt(meal, at), orderedNeedAt(order, at));
  }

  return needs;
};

/** A critter as replaying its needs takes it: where they were stored, and all that moves them on. */
export type NeedyCritter = {
  readonly needs: StoredNeeds;
  readonly status: AgentStatus;
  readonly home: string | null;
  readonly meal: StoredMeal | null;
  readonly order: StoredOrder | null;
};

/** `critter`'s needs at `minute`, replayed with its own breaks, its meal and its order. */
export const critterNeedsAt = (critter: NeedyCritter, minute: number): CritterNeeds => {
  return needsAt(
    critter.needs,
    critter.status,
    minute,
    breaksOf(critter),
    critter.meal,
    critter.order,
  );
};
