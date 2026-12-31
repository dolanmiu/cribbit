import type { IFirestoreRulesModelConstructor } from "@firestore-rules/model";

import {
  collections,
  type ViewAskDocument,
  type ViewDocument,
  type ViewReadingDocument,
} from "@punktown/models";

import {
  anyOf,
  changesOnly,
  field,
  incoming,
  signedInUid,
  stampedNow,
  stored,
  unchanged,
} from "./conditions";
import { createContentRules } from "./contentRules";
import { runsCritter } from "./leases";
import type { RootFunctions } from "./rootFunctions";

/**
 * What a piece shows from a service. Its recipe calls tools on somebody's
 * computer, signed in as them, so only whoever runs its critter may write
 * one: nobody else can have that computer read something for them. Everyone
 * in the crib may see it, and take it down.
 */
export const createViewsRules = (root: RootFunctions): IFirestoreRulesModelConstructor => {
  const built = [
    `${field<ViewDocument>(incoming, "builtBy")} == ${signedInUid}`,
    stampedNow<ViewDocument>("builtAt"),
    runsCritter(field<ViewDocument>(incoming, "critterId")),
  ];

  return createContentRules(root, {
    path: `/${collections.views}/{furnitureId}`,
    isValid: root.isView,
    onCreate: built,
    onUpdate: built,
  });
};

/**
 * The latest reading of each view, which only the runner of the critter the
 * view names may write, along with the view or after it. A try that failed
 * leaves the time of the last good one alone.
 */
export const createViewReadingsRules = (root: RootFunctions): IFirestoreRulesModelConstructor => {
  const view = `/databases/$(database)/documents/${collections.cribs}/$(cribId)/${collections.views}/$(furnitureId)`;
  const read = [
    `${field<ViewReadingDocument>(incoming, "readBy")} == ${signedInUid}`,
    stampedNow<ViewReadingDocument>("triedAt"),
    `${field<ViewDocument>(`getAfter(${view}).data`, "critterId")} == ${field<ViewReadingDocument>(incoming, "critterId")}`,
    runsCritter(field<ViewReadingDocument>(incoming, "critterId")),
  ];

  return createContentRules(root, {
    path: `/${collections.viewReadings}/{furnitureId}`,
    isValid: root.isViewReading,
    onCreate: [...read, stampedNow<ViewReadingDocument>("readAt")],
    onUpdate: [
      ...read,
      anyOf(stampedNow<ViewReadingDocument>("readAt"), unchanged<ViewReadingDocument>("readAt")),
    ],
  });
};

/**
 * What people ask of views. Anyone in the crib may ask, and only the runner
 * of the critter asked may answer, once.
 */
export const createViewAsksRules = (root: RootFunctions): IFirestoreRulesModelConstructor =>
  createContentRules(root, {
    path: `/${collections.viewAsks}/{askId}`,
    isValid: root.isViewAsk,
    onCreate: [
      `${field<ViewAskDocument>(incoming, "askedBy")} == ${signedInUid}`,
      stampedNow<ViewAskDocument>("askedAt"),
      `${field<ViewAskDocument>(incoming, "answer")} == null`,
      `${field<ViewAskDocument>(incoming, "problem")} == null`,
      `${field<ViewAskDocument>(incoming, "over")} == false`,
    ],
    onUpdate: [
      `${field<ViewAskDocument>(stored, "over")} == false`,
      `${field<ViewAskDocument>(incoming, "over")} == true`,
      changesOnly<ViewAskDocument>("answer", "problem", "over"),
      runsCritter(field<ViewAskDocument>(stored, "critterId")),
    ],
  });
