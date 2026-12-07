import { FirestoreRulesModel, type IFirestoreRulesModelConstructor } from "@firestore-rules/model";

import {
  collections,
  type CritterDocument,
  type FurnitureDocument,
  mainPlanId,
  type PlanDocument,
  type TaskDocument,
} from "@cribbit/models";

import {
  allOf,
  type BooleanFunction,
  call,
  type Condition,
  field,
  incoming,
  rule,
  signedInUid,
  stampedNow,
  unchanged,
} from "./conditions";
import type { RootFunctions } from "./rootFunctions";

type ContentRules = {
  readonly path: string;
  /** The schema check from the root that every write has to pass. */
  readonly isValid: BooleanFunction;
  /** What else a new document must satisfy, such as who and when it records. */
  readonly onCreate: readonly string[];
  /** What else a changed document must satisfy, usually that its history stays put. */
  readonly onUpdate: readonly string[];
};

/**
 * Something inside a crib that every member may read and write alike, held to
 * its schema on every write. Players build, queue work and tend critters
 * together, so these differ only in what each records about who and when.
 */
function createContentRules(
  root: RootFunctions,
  content: ContentRules,
): IFirestoreRulesModelConstructor {
  const isMember = (): string => call(root.isCribMember, "cribId");
  const isMemberAfter = (): string => call(root.isCribMemberAfter, "cribId");
  const isValid = call(content.isValid, incoming);

  return class extends FirestoreRulesModel {
    override get path(): string {
      return content.path;
    }

    override get(): Condition {
      return rule(isMember());
    }

    override list(): Condition {
      return rule(isMember());
    }

    override create(): Condition {
      return rule(allOf(isMemberAfter(), isValid, ...content.onCreate));
    }

    override update(): Condition {
      return rule(allOf(isMemberAfter(), isValid, ...content.onUpdate));
    }

    override delete(): Condition {
      return rule(isMember());
    }
  };
}

/** The crib's walls and fittings: one document, written whole by every building gesture. */
export function createPlansRules(root: RootFunctions): IFirestoreRulesModelConstructor {
  const stamped = [
    `planId == '${mainPlanId}'`,
    `${field<PlanDocument>(incoming, "updatedBy")} == ${signedInUid}`,
    stampedNow<PlanDocument>("updatedAt"),
  ];

  return createContentRules(root, {
    path: `/${collections.plans}/{planId}`,
    isValid: root.isPlan,
    onCreate: stamped,
    onUpdate: stamped,
  });
}

export function createCrittersRules(root: RootFunctions): IFirestoreRulesModelConstructor {
  return createContentRules(root, {
    path: `/${collections.critters}/{critterId}`,
    isValid: root.isCritter,
    onCreate: [stampedNow<CritterDocument>("createdAt")],
    onUpdate: [unchanged<CritterDocument>("createdAt")],
  });
}

export function createTasksRules(root: RootFunctions): IFirestoreRulesModelConstructor {
  return createContentRules(root, {
    path: `/${collections.tasks}/{taskId}`,
    isValid: root.isTask,
    onCreate: [
      `${field<TaskDocument>(incoming, "createdBy")} == ${signedInUid}`,
      stampedNow<TaskDocument>("createdAt"),
      stampedNow<TaskDocument>("updatedAt"),
    ],
    onUpdate: [
      unchanged<TaskDocument>("createdBy"),
      unchanged<TaskDocument>("createdAt"),
      stampedNow<TaskDocument>("updatedAt"),
    ],
  });
}

export function createFurnitureRules(root: RootFunctions): IFirestoreRulesModelConstructor {
  return createContentRules(root, {
    path: `/${collections.furniture}/{itemId}`,
    isValid: root.isFurniture,
    onCreate: [
      `${field<FurnitureDocument>(incoming, "placedBy")} == ${signedInUid}`,
      stampedNow<FurnitureDocument>("placedAt"),
    ],
    onUpdate: [unchanged<FurnitureDocument>("placedBy"), unchanged<FurnitureDocument>("placedAt")],
  });
}
