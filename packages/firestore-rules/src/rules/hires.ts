import type { IFirestoreRulesModelConstructor } from "@firestore-rules/model";

import { collections, type HireAnswer, type HireDocument } from "@punktown/models";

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

/** The two sides of a hire: the critter each is, and where what it said is kept. */
const sides = [
  { critter: "manager", answer: "managerAnswer" },
  { critter: "hired", answer: "hiredAnswer" },
] as const satisfies readonly {
  readonly critter: keyof HireDocument;
  readonly answer: keyof HireDocument;
}[];

/**
 * Which critters work for which, each hire under the ids of the two. Anyone in
 * the crib may suggest one, but each side's word is only ever written by
 * whoever runs that critter, once for each offer, so nobody can agree on
 * another's behalf. An agent making an offer agrees to it as it does. Either
 * side can end one, as anyone in the crib can.
 */
export const createHiresRules = (root: RootFunctions): IFirestoreRulesModelConstructor => {
  const from = (data: string, name: keyof HireDocument): string => field<HireDocument>(data, name);
  const critterExists = (id: string): string =>
    `exists(/databases/$(database)/documents/${collections.cribs}/$(cribId)/${collections.critters}/$(${id}))`;
  const offered = [
    `hireId == ${from(incoming, "manager")} + '_' + ${from(incoming, "hired")}`,
    `${from(incoming, "manager")} != ${from(incoming, "hired")}`,
    `${from(incoming, "job")}.size() > 0`,
    `${from(incoming, "offeredBy")} == ${signedInUid}`,
    stampedNow<HireDocument>("offeredAt"),
    ...sides.map(({ critter }) => critterExists(from(incoming, critter))),
    ...sides.map(({ critter, answer }) =>
      anyOf(
        `${from(incoming, answer)} == null`,
        allOf(
          `${field<HireAnswer>(from(incoming, answer), "agrees")} == true`,
          runsCritter(from(incoming, critter)),
        ),
      ),
    ),
  ];
  const answered = sides.map(({ critter, answer }) =>
    allOf(
      changesOnly<HireDocument>(answer, "updatedAt"),
      `${from(stored, answer)} == null`,
      `${from(incoming, answer)} != null`,
      runsCritter(from(stored, critter)),
    ),
  );

  return createContentRules(root, {
    path: `/${collections.hires}/{hireId}`,
    isValid: root.isHire,
    onCreate: [stampedNow<HireDocument>("updatedAt"), ...offered],
    onUpdate: [stampedNow<HireDocument>("updatedAt"), anyOf(allOf(...offered), ...answered)],
  });
};
