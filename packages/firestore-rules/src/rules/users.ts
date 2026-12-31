import { FirestoreRulesModel, type IFirestoreRulesModelConstructor } from "@firestore-rules/model";

import { collections, type UserDocument } from "@punktown/models";

import {
  allOf,
  call,
  type Condition,
  incoming,
  rule,
  signedInUid,
  stampedNow,
  unchanged,
} from "./conditions";
import type { RootFunctions } from "./rootFunctions";

/**
 * Accounts. Each person reads and writes only their own; crib-mates see the
 * name and photo copied onto their membership instead.
 */
export const createUsersRules = (root: RootFunctions): IFirestoreRulesModelConstructor => {
  const isSelf = `uid == ${signedInUid}`;

  return class extends FirestoreRulesModel {
    override get path(): string {
      return `/${collections.users}/{uid}`;
    }

    override get(): Condition {
      return rule(isSelf);
    }

    override create(): Condition {
      return rule(
        allOf(isSelf, call(root.isUser, incoming), stampedNow<UserDocument>("createdAt")),
      );
    }

    override update(): Condition {
      return rule(allOf(isSelf, call(root.isUser, incoming), unchanged<UserDocument>("createdAt")));
    }
  };
};
