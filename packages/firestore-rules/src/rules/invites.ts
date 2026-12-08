import { FirestoreRulesModel, type IFirestoreRulesModelConstructor } from "@firestore-rules/model";

import { collections, type InviteDocument } from "@cribbit/models";

import {
  allOf,
  call,
  type Condition,
  field,
  incoming,
  rule,
  signedInUid,
  stampedNow,
  stored,
} from "./conditions";
import type { RootFunctions } from "./rootFunctions";

/** How long an invite can stay open, so a leaked link stops working on its own. */
export const longestInvite = "duration.value(7, 'd')";

/**
 * Invitations into a crib. Anyone signed in may read one whose code they hold,
 * which is how the person invited sees whose crib it is before joining, but no
 * one can list them, so a code is only ever learned from its link. Only the
 * crib's owner opens or withdraws one.
 */
export const createInvitesRules = (root: RootFunctions): IFirestoreRulesModelConstructor => {
  return class extends FirestoreRulesModel {
    override get path(): string {
      return `/${collections.invites}/{code}`;
    }

    override get(): Condition {
      return rule(call(root.isSignedIn));
    }

    override create(): Condition {
      const expiresAt = field<InviteDocument>(incoming, "expiresAt");

      return rule(
        allOf(
          call(root.isInvite, incoming),
          call(root.isCribOwner, field<InviteDocument>(incoming, "cribId")),
          `${field<InviteDocument>(incoming, "createdBy")} == ${signedInUid}`,
          stampedNow<InviteDocument>("createdAt"),
          `${expiresAt} > request.time`,
          `${expiresAt} <= request.time + ${longestInvite}`,
        ),
      );
    }

    override delete(): Condition {
      return rule(call(root.isCribOwner, field<InviteDocument>(stored, "cribId")));
    }
  };
};
