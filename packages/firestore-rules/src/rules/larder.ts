import type { IFirestoreRulesModelConstructor } from "@firestore-rules/model";

import {
  collections,
  groceryKinds,
  type LarderDocument,
  type MealDocument,
} from "@punktown/models";

import {
  allOf,
  anyOf,
  field,
  incoming,
  listOf,
  signedInUid,
  stampedNow,
  stored,
} from "./conditions";
import { createContentRules } from "./contentRules";
import { paidForGroceries } from "./purses";
import type { RootFunctions } from "./rootFunctions";

/**
 * A crib's groceries, one document for each, under the grocery's own kind.
 * Any member may order more, as themselves, but only as the same write pays
 * for it: the purse names this grocery, and its own rules charge its price
 * for each one more there is (see `createPursesRules`). So nothing arrives
 * free, nothing is kept that isn't a grocery, and nobody takes the larder
 * away.
 *
 * A critter making a meal takes one of each grocery it cooks with, named by
 * the meal its runner writes in the same write (see `createMealsRules`), so
 * food only leaves the larder to be eaten. In a hosted crib, PunkTown's server
 * takes it for the critters it holds.
 */
export const createLarderRules = (root: RootFunctions): IFirestoreRulesModelConstructor => {
  const count = field<LarderDocument>(incoming, "count");
  const change = field<LarderDocument>(incoming, "change");
  const stamped = [
    `groceryId in ${listOf(groceryKinds)}`,
    `${field<LarderDocument>(incoming, "changedBy")} == ${signedInUid}`,
    stampedNow<LarderDocument>("changedAt"),
  ];
  const delivered = (before: string): string =>
    allOf(
      `${change}.kind == 'delivered'`,
      `${change}.id == ${signedInUid}`,
      `${count} > ${before}`,
      paidForGroceries("groceryId"),
    );

  const before = field<LarderDocument>(stored, "count");
  const meal = `getAfter(/databases/$(database)/documents/${collections.cribs}/$(cribId)/${collections.meals}/$(${change}.id)).data`;
  const taken = allOf(
    `${change}.kind == 'taken'`,
    `${count} == ${before} - 1`,
    `${field<MealDocument>(meal, "cookedAt")} == request.time`,
    `groceryId in ${field<MealDocument>(meal, "with")}`,
  );

  return createContentRules(root, {
    path: `/${collections.larder}/{groceryId}`,
    isValid: root.isLarder,
    onCreate: [...stamped, delivered("0")],
    onUpdate: [...stamped, anyOf(delivered(before), taken)],
    onDelete: ["false"],
    server: { onUpdate: [...stamped, taken] },
  });
};
