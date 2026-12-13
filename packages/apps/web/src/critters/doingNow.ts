import { bathActivity, type CritterNeeds, mealActivity, type StoredMeal } from "@cribbit/crib";
import type { FurnitureKind } from "@cribbit/models";

/**
 * What a critter is doing about a meal or its wash at `minute`, in the HUD's
 * words, or `null` when it's doing neither, so its card says it's cooking on
 * the hob or soaking in the bath rather than only that it's peckish or
 * grubby. It washes with what the crib has, `kinds`.
 */
export const doingNow = (
  critterId: string,
  meal: StoredMeal | null,
  needs: CritterNeeds,
  minute: number,
  kinds: readonly FurnitureKind[],
): string | null => {
  return mealActivity(meal, minute) ?? bathActivity(critterId, needs, kinds);
};
