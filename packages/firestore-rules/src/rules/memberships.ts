import { FirestoreRulesModel, type IFirestoreRulesModelConstructor } from "@firestore-rules/model";

import { collections, type MemberDocument } from "@punktown/models";

import { allOf, call, type Condition, field, rule, signedInUid, stored } from "./conditions";
import type { RootFunctions } from "./rootFunctions";

/**
 * Someone's memberships across every crib, for the collection-group query that
 * lists the cribs they belong to. A query may only ask for the caller's own,
 * which the rules can prove from its `uid` filter alone.
 */
export const createMembershipsRules = (root: RootFunctions): IFirestoreRulesModelConstructor => {
  return class extends FirestoreRulesModel {
    override get path(): string {
      return `/{path=**}/${collections.members}/{memberUid}`;
    }

    override list(): Condition {
      return rule(
        allOf(call(root.isSignedIn), `${field<MemberDocument>(stored, "uid")} == ${signedInUid}`),
      );
    }
  };
};
