import type { IFirestoreRulesModelConstructor } from "@firestore-rules/model";

import { collections, type LeaseDocument, type Timestamp } from "@punktown/models";

import {
  allOf,
  anyOf,
  type BooleanFunction,
  field,
  incoming,
  signedInUid,
  stampedNow,
  stored,
} from "./conditions";
import { createContentRules } from "./contentRules";
import { runsCritter } from "./leases";
import type { RootFunctions } from "./rootFunctions";
import { isLiveRunner } from "./runners";

/** What everything that directs a critter's agent records: who wrote it, and when. */
type Directing = { readonly writtenBy: string; readonly writtenAt: Timestamp };

/**
 * Something that directs a critter's agent, kept under the critter's own id.
 * The agent runs on somebody's computer, so it's theirs to say: whoever is
 * running the critter writes it first, and may write over one somebody else
 * left. While nothing runs the critter, only whoever wrote it may change it.
 * Everyone in the crib can read it, since they share the meadow with whoever
 * it directs, and it's never deleted, only written over.
 */
export const createDirectingRules = (
  root: RootFunctions,
  directing: { readonly collection: string; readonly isValid: BooleanFunction },
): IFirestoreRulesModelConstructor => {
  const lease = `/databases/$(database)/documents/${collections.cribs}/$(cribId)/${collections.leases}/$(critterId)`;
  const holder = `get(${lease}).data`;
  const isHeld = allOf(`exists(${lease})`, isLiveRunner(field<LeaseDocument>(holder, "runner")));
  const runsIt = runsCritter("critterId");
  const wroteIt = `${field<Directing>(stored, "writtenBy")} == ${signedInUid}`;
  const written = [
    `${field<Directing>(incoming, "writtenBy")} == ${signedInUid}`,
    stampedNow<Directing>("writtenAt"),
  ];

  return createContentRules(root, {
    path: `/${directing.collection}/{critterId}`,
    isValid: directing.isValid,
    onCreate: [...written, runsIt],
    onUpdate: [...written, anyOf(runsIt, allOf(`!(${isHeld})`, wroteIt))],
    onDelete: ["false"],
  });
};
