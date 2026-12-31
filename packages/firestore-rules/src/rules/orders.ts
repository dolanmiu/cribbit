import type { IFirestoreRulesModelConstructor } from "@firestore-rules/model";

import { collections, type LeaseDocument, type OrderDocument } from "@punktown/models";

import {
  allOf,
  anyOf,
  changesOnly,
  field,
  incoming,
  signedInUid,
  stampedNow,
  stored,
} from "./conditions";
import { createContentRules } from "./contentRules";
import type { RootFunctions } from "./rootFunctions";

/**
 * What each critter was last sent to do, under the critter's own id. Any
 * member may send a critter somewhere, as themselves and just now, leaving
 * it waiting to set off. Only the runner running the critter sets it off, as
 * only it changes what the critter is doing, and it fills in nothing but
 * when and for how long, once. In a hosted crib, PunkTown's server sets off
 * the critters it holds.
 */
export const createOrdersRules = (root: RootFunctions): IFirestoreRulesModelConstructor => {
  const lease = `/databases/$(database)/documents/${collections.cribs}/$(cribId)/${collections.leases}/$(critterId)`;
  const given = allOf(
    `${field<OrderDocument>(incoming, "givenBy")} == ${signedInUid}`,
    stampedNow<OrderDocument>("givenAt"),
    `${field<OrderDocument>(incoming, "startedAt")} == null`,
    `${field<OrderDocument>(incoming, "minutes")} == null`,
  );
  const setOff = allOf(
    `exists(${lease})`,
    `${field<LeaseDocument>(`get(${lease}).data`, "uid")} == ${signedInUid}`,
    `${field<OrderDocument>(stored, "startedAt")} == null`,
    changesOnly<OrderDocument>("startedAt", "minutes"),
    `${field<OrderDocument>(incoming, "startedAt")} is int`,
    `${field<OrderDocument>(incoming, "minutes")} is int`,
  );

  return createContentRules(root, {
    path: `/${collections.orders}/{critterId}`,
    isValid: root.isOrder,
    onCreate: [given],
    onUpdate: [anyOf(given, setOff)],
    server: { onUpdate: [setOff] },
  });
};
