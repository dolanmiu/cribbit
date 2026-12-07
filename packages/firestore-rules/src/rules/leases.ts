import { FirestoreRulesModel, type IFirestoreRulesModelConstructor } from "@firestore-rules/model";

import { collections, type LeaseDocument, type RunnerDocument } from "@cribbit/models";

import {
  allOf,
  anyOf,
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
import { isLiveRunner, runnerPath } from "./runners";

/**
 * Which runner runs each critter. A lease can only name one of the claimant's
 * own live runners, and only for a critter that exists. Nobody takes a lease
 * from a runner that is still beating: it is handed back first, or its runner
 * stops beating and loses it. That is what keeps two computers from running one
 * critter, whatever each thinks the crib looks like.
 */
export function createLeasesRules(root: RootFunctions): IFirestoreRulesModelConstructor {
  const isMember = call(root.isCribMember, "cribId");
  const claimant = field<LeaseDocument>(incoming, "runner");
  const holder = field<LeaseDocument>(stored, "runner");
  const isClaim = allOf(
    isMember,
    call(root.isLease, incoming),
    `${field<LeaseDocument>(incoming, "uid")} == ${signedInUid}`,
    `${field<RunnerDocument>(`get(${runnerPath(claimant)}).data`, "uid")} == ${signedInUid}`,
    isLiveRunner(claimant),
    stampedNow<LeaseDocument>("since"),
    `exists(/databases/$(database)/documents/${collections.cribs}/$(cribId)/${collections.critters}/$(critterId))`,
  );

  return class extends FirestoreRulesModel {
    override get path(): string {
      return `/${collections.leases}/{critterId}`;
    }

    override get(): Condition {
      return rule(isMember);
    }

    override list(): Condition {
      return rule(isMember);
    }

    override create(): Condition {
      return rule(isClaim);
    }

    // Taking over a lease whose runner has stopped beating.
    override update(): Condition {
      return rule(allOf(isClaim, `!${isLiveRunner(holder)}`));
    }

    // Handing a critter back, or clearing a lease nobody is left to hand back.
    override delete(): Condition {
      return rule(
        allOf(
          isMember,
          anyOf(
            `${field<LeaseDocument>(stored, "uid")} == ${signedInUid}`,
            `!${isLiveRunner(holder)}`,
          ),
        ),
      );
    }
  };
}
