import type { IFirestoreRulesModelConstructor } from "@firestore-rules/model";

import { collections } from "@punktown/models";

import { createDirectingRules } from "./directing";
import type { RootFunctions } from "./rootFunctions";

/**
 * What each critter remembers, which its agent goes by in every task on
 * somebody's computer, so it's theirs to change (`createDirectingRules`).
 * Anyone in the crib can read it, so nobody else can slip an agent an
 * instruction by having its critter remember it.
 */
export const createMemoriesRules = (root: RootFunctions): IFirestoreRulesModelConstructor =>
  createDirectingRules(root, { collection: collections.memories, isValid: root.isMemory });
