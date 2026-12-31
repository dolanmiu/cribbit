import type { IFirestoreRulesModelConstructor } from "@firestore-rules/model";

import { collections } from "@punktown/models";

import { createDirectingRules } from "./directing";
import type { RootFunctions } from "./rootFunctions";

/**
 * When each critter works, and what at. A schedule sets an agent going on
 * somebody's computer with nobody there to ask it to, so it's theirs to say
 * (`createDirectingRules`).
 */
export const createSchedulesRules = (root: RootFunctions): IFirestoreRulesModelConstructor =>
  createDirectingRules(root, { collection: collections.schedules, isValid: root.isSchedule });
