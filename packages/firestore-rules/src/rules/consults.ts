import type { IFirestoreRulesModelConstructor } from "@firestore-rules/model";

import { collections, type ConsultDocument } from "@punktown/models";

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
import { runsCritter } from "./leases";
import type { RootFunctions } from "./rootFunctions";

/**
 * What critters ask each other, each under the id of the critter asking.
 * Whoever runs that critter asks, or gives up waiting, and only whoever runs
 * the critter asked may answer, so nobody can put words in another's mouth:
 * the agent that asked goes by what it's told.
 */
export const createConsultsRules = (root: RootFunctions): IFirestoreRulesModelConstructor => {
  const asked = [
    `${field<ConsultDocument>(incoming, "from")} == consultId`,
    `${field<ConsultDocument>(incoming, "to")} != consultId`,
    `${field<ConsultDocument>(incoming, "question")}.size() > 0`,
    `${field<ConsultDocument>(incoming, "answer")} == null`,
    `${field<ConsultDocument>(incoming, "over")} == false`,
    `${field<ConsultDocument>(incoming, "askedBy")} == ${signedInUid}`,
    stampedNow<ConsultDocument>("askedAt"),
    runsCritter("consultId"),
  ];
  const ended = [
    `${field<ConsultDocument>(stored, "over")} == false`,
    `${field<ConsultDocument>(incoming, "over")} == true`,
  ];
  const answered = [
    ...ended,
    changesOnly<ConsultDocument>("answer", "over", "updatedAt"),
    runsCritter(field<ConsultDocument>(stored, "to")),
  ];
  const givenUpOn = [
    ...ended,
    changesOnly<ConsultDocument>("over", "updatedAt"),
    runsCritter("consultId"),
  ];

  return createContentRules(root, {
    path: `/${collections.consults}/{consultId}`,
    isValid: root.isConsult,
    onCreate: [stampedNow<ConsultDocument>("updatedAt"), ...asked],
    onUpdate: [
      stampedNow<ConsultDocument>("updatedAt"),
      anyOf(allOf(...asked), allOf(...answered), allOf(...givenUpOn)),
    ],
  });
};
