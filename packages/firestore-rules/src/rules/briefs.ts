import type { IFirestoreRulesModelConstructor } from "@firestore-rules/model";

import { type BriefDocument, collections, type LeaseDocument } from "@cribbit/models";

import { allOf, anyOf, field, incoming, signedInUid, stampedNow, stored } from "./conditions";
import { createContentRules } from "./contentRules";
import type { RootFunctions } from "./rootFunctions";
import { isLiveRunner } from "./runners";

/**
 * Who each critter is, under the critter's own id. It becomes the system
 * prompt of an agent on somebody's computer, so it's theirs: whoever is
 * running the critter says it first, and may write over one somebody else
 * left. While nothing runs the critter, only whoever wrote it may change it.
 * Everyone in the crib can read it, since they share the meadow with whoever
 * it describes.
 *
 * One is never deleted, only written blank: a critter with none has its
 * checkout, so whoever could delete one could hand it back the files its
 * person had kept it from.
 */
export const createBriefsRules = (root: RootFunctions): IFirestoreRulesModelConstructor => {
  const lease = `/databases/$(database)/documents/${collections.cribs}/$(cribId)/${collections.leases}/$(critterId)`;
  const holder = `get(${lease}).data`;
  const isHeld = allOf(`exists(${lease})`, isLiveRunner(field<LeaseDocument>(holder, "runner")));
  const runsIt = allOf(
    `exists(${lease})`,
    `${field<LeaseDocument>(holder, "uid")} == ${signedInUid}`,
  );
  const wroteIt = `${field<BriefDocument>(stored, "writtenBy")} == ${signedInUid}`;
  const mayChange = anyOf(runsIt, allOf(`!(${isHeld})`, wroteIt));
  const written = [
    `${field<BriefDocument>(incoming, "writtenBy")} == ${signedInUid}`,
    stampedNow<BriefDocument>("writtenAt"),
  ];

  return createContentRules(root, {
    path: `/${collections.briefs}/{critterId}`,
    isValid: root.isBrief,
    onCreate: [...written, runsIt],
    onUpdate: [...written, mayChange],
    onDelete: ["false"],
  });
};
