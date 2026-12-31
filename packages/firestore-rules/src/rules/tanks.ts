import type { IFirestoreRulesModelConstructor } from "@firestore-rules/model";

import { collections, type TankDocument } from "@punktown/models";

import { field, incoming, signedInUid, stampedNow } from "./conditions";
import { createContentRules } from "./contentRules";
import type { RootFunctions } from "./rootFunctions";

/**
 * How each fish tank or terrarium has been kept, under the id of its piece.
 * Any member may feed, mist or clean a tank, as themselves and just now, so
 * a household keeps its tanks together; and only a piece that stands, or is
 * being put down in the same write, has one, so upkeep never outlives what
 * it keeps.
 */
export const createTanksRules = (root: RootFunctions): IFirestoreRulesModelConstructor => {
  const piece = `/databases/$(database)/documents/${collections.cribs}/$(cribId)/${collections.furniture}/$(furnitureId)`;
  const kept = [
    `existsAfter(${piece})`,
    `${field<TankDocument>(incoming, "keptBy")} == ${signedInUid}`,
    stampedNow<TankDocument>("keptAt"),
  ];

  return createContentRules(root, {
    path: `/${collections.tanks}/{furnitureId}`,
    isValid: root.isTank,
    onCreate: kept,
    onUpdate: kept,
  });
};
