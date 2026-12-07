import { FirestoreRulesModel, type IFirestoreRulesModelConstructor } from "@firestore-rules/model";

import { collections, type CribDocument } from "@cribbit/models";

import {
  allOf,
  anyOf,
  call,
  changesOnly,
  type Condition,
  field,
  incoming,
  rule,
  signedInUid,
  stampedNow,
  unchanged,
} from "./conditions";
import {
  createCrittersRules,
  createFurnitureRules,
  createPlansRules,
  createTasksRules,
} from "./cribContents";
import { createMembersRules } from "./members";
import type { RootFunctions } from "./rootFunctions";

/**
 * Cribs, and everything inside them. Only members see a crib. Every member
 * sets the shared clock; only the owner renames or deletes it.
 */
export function createCribsRules(root: RootFunctions): IFirestoreRulesModelConstructor {
  const clockSetAt = `${field<CribDocument>(incoming, "clock")}.setAt == request.time`;

  return class extends FirestoreRulesModel {
    override get path(): string {
      return `/${collections.cribs}/{cribId}`;
    }

    override get(): Condition {
      return rule(call(root.isCribMember, "cribId"));
    }

    // The crib is made in one batch with its owner's membership, so it is never
    // left with nobody able to open it.
    override create(): Condition {
      return rule(
        allOf(
          call(root.isCrib, incoming),
          `${field<CribDocument>(incoming, "ownerUid")} == ${signedInUid}`,
          stampedNow<CribDocument>("createdAt"),
          clockSetAt,
          `existsAfter(/databases/$(database)/documents/${collections.cribs}/$(cribId)/${collections.members}/$(${signedInUid}))`,
        ),
      );
    }

    // A changed clock is stamped with the server's time, which is what every
    // player counts meadow minutes on from.
    override update(): Condition {
      return rule(
        allOf(
          call(root.isCribMember, "cribId"),
          call(root.isCrib, incoming),
          unchanged<CribDocument>("ownerUid"),
          unchanged<CribDocument>("createdAt"),
          anyOf(unchanged<CribDocument>("clock"), clockSetAt),
          anyOf(
            changesOnly<CribDocument>("clock"),
            allOf(call(root.isCribOwner, "cribId"), changesOnly<CribDocument>("name", "clock")),
          ),
        ),
      );
    }

    override delete(): Condition {
      return rule(call(root.isCribOwner, "cribId"));
    }

    get members(): void {
      return this.defineModel(createMembersRules(root));
    }

    get plans(): void {
      return this.defineModel(createPlansRules(root));
    }

    get critters(): void {
      return this.defineModel(createCrittersRules(root));
    }

    get tasks(): void {
      return this.defineModel(createTasksRules(root));
    }

    get furniture(): void {
      return this.defineModel(createFurnitureRules(root));
    }
  };
}
