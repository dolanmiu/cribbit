import type { IFirestoreRulesModelConstructor } from "@firestore-rules/model";

import { collections, type LeaseDocument, type MealDocument } from "@punktown/models";

import { field, incoming, signedInUid, stampedNow } from "./conditions";
import { createContentRules } from "./contentRules";
import type { RootFunctions } from "./rootFunctions";

/**
 * The meal each critter last made, under the critter's own id. Only the
 * runner running the critter cooks for it, as only it changes what the
 * critter is doing, so a computer that lost the lease while it slept never
 * starts a second meal over the one the new runner started. The groceries
 * it took come out of the larder in the same write (see `createLarderRules`).
 * In a hosted crib, PunkTown's server cooks for the critters it holds.
 */
export const createMealsRules = (root: RootFunctions): IFirestoreRulesModelConstructor => {
  const lease = `/databases/$(database)/documents/${collections.cribs}/$(cribId)/${collections.leases}/$(critterId)`;
  const cooked = [
    `exists(${lease})`,
    `${field<LeaseDocument>(`get(${lease}).data`, "uid")} == ${signedInUid}`,
    `${field<MealDocument>(incoming, "cookedBy")} == ${signedInUid}`,
    stampedNow<MealDocument>("cookedAt"),
  ];

  return createContentRules(root, {
    path: `/${collections.meals}/{critterId}`,
    isValid: root.isMeal,
    onCreate: cooked,
    onUpdate: cooked,
    server: { onCreate: cooked, onUpdate: cooked },
  });
};
