import type { IFirestoreRulesModelConstructor } from "@firestore-rules/model";

import { collections } from "@punktown/models";

import { createDirectingRules } from "./directing";
import type { RootFunctions } from "./rootFunctions";

/**
 * Who each critter is, which becomes the system prompt of an agent on
 * somebody's computer, so it's theirs to say (`createDirectingRules`).
 *
 * One is never deleted, only written blank: a critter with none has its
 * checkout, so whoever could delete one could hand it back the files its
 * person had kept it from.
 */
export const createBriefsRules = (root: RootFunctions): IFirestoreRulesModelConstructor =>
  createDirectingRules(root, { collection: collections.briefs, isValid: root.isBrief });
