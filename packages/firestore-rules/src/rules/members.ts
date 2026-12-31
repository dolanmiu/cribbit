import { FirestoreRulesModel, type IFirestoreRulesModelConstructor } from "@firestore-rules/model";

import {
  collections,
  type CribDocument,
  type InviteDocument,
  type MemberDocument,
} from "@punktown/models";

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
  stored,
} from "./conditions";
import type { RootFunctions } from "./rootFunctions";

const crib = `/databases/$(database)/documents/${collections.cribs}/$(cribId)`;

/**
 * Who belongs to a crib. A membership's id is its person's uid, so the rules
 * answer "is this person in the crib?" with one `exists`.
 *
 * Nobody adds anyone else: each person writes their own membership, and only in
 * two ways. The owner writes theirs in the same batch that makes the crib, which
 * the crib as it will stand afterwards proves. A player writes theirs with an
 * invite code, which has to belong to this crib and still be open.
 */
export const createMembersRules = (root: RootFunctions): IFirestoreRulesModelConstructor => {
  const isSelf = `uid == ${signedInUid}`;

  return class extends FirestoreRulesModel {
    override get path(): string {
      return `/${collections.members}/{uid}`;
    }

    override get(): Condition {
      return rule(call(root.isCribMember, "cribId"));
    }

    override list(): Condition {
      return rule(call(root.isCribMember, "cribId"));
    }

    override create(): Condition {
      const role = field<MemberDocument>(incoming, "role");
      const invite = field<MemberDocument>(incoming, "invite");
      const opened = `get(/databases/$(database)/documents/${collections.invites}/$(${invite})).data`;

      return rule(
        allOf(
          isSelf,
          call(root.isMember, incoming),
          `${field<MemberDocument>(incoming, "uid")} == uid`,
          stampedNow<MemberDocument>("joinedAt"),
          anyOf(
            allOf(
              `${role} == 'owner'`,
              `${invite} == null`,
              `${field<CribDocument>(`getAfter(${crib}).data`, "ownerUid")} == uid`,
            ),
            allOf(
              `${role} == 'player'`,
              `${invite} != null`,
              `${field<InviteDocument>(opened, "cribId")} == cribId`,
              `${field<InviteDocument>(opened, "expiresAt")} > request.time`,
            ),
          ),
        ),
      );
    }

    override update(): Condition {
      return rule(
        allOf(
          isSelf,
          call(root.isMember, incoming),
          changesOnly<MemberDocument>("displayName", "photoUrl"),
        ),
      );
    }

    // A player may leave, and the owner may remove a player. The owner cannot
    // leave their own crib, which would leave it with nobody able to run it;
    // they delete the crib instead.
    override delete(): Condition {
      return rule(
        anyOf(
          allOf(isSelf, `${field<MemberDocument>(stored, "role")} != 'owner'`),
          allOf(call(root.isCribOwner, "cribId"), `uid != ${signedInUid}`),
        ),
      );
    }
  };
};
