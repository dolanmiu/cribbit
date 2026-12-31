import type { IFirestoreRulesModelConstructor } from "@firestore-rules/model";

import { collections } from "@punktown/models";

import { createDirectingRules } from "./directing";
import type { RootFunctions } from "./rootFunctions";

/**
 * What each critter does with its own time, and how many calls a day it may
 * make for it. They're made on somebody's computer with their tokens, so the
 * limit is theirs to say (`createDirectingRules`).
 */
export const createFreeWillsRules = (root: RootFunctions): IFirestoreRulesModelConstructor =>
  createDirectingRules(root, { collection: collections.freeWills, isValid: root.isFreeWill });
