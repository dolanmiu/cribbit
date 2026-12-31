import { FirestoreRulesModel, type IFirestoreRulesModelConstructor } from "@firestore-rules/model";

import {
  collections,
  type CritterDocument,
  type LeaseDocument,
  type RunnerDocument,
} from "@punktown/models";

import {
  allOf,
  anyOf,
  call,
  type Condition,
  field,
  fieldOr,
  incoming,
  rule,
  signedInUid,
  stampedNow,
  stored,
} from "./conditions";
import type { RootFunctions } from "./rootFunctions";
import { isLiveRunner, runnerPath } from "./runners";

/**
 * Whether the person writing runs the critter whose id the rules expression
 * `critterId` gives, by the lease their runner holds on it. Writes that speak
 * for a critter's agent go by it.
 */
export const runsCritter = (critterId: string): string => {
  const lease = `/databases/$(database)/documents/${collections.cribs}/$(cribId)/${collections.leases}/$(${critterId})`;

  return allOf(
    `exists(${lease})`,
    `${field<LeaseDocument>(`get(${lease}).data`, "uid")} == ${signedInUid}`,
  );
};

/**
 * Which runner runs each critter. A lease can only name one of the claimant's
 * own live runners, and only for a critter that exists and shares the
 * runner's home: a critter whose agent works in a checkout runs only in that
 * checkout's terminal, and one with no home only in a browser. Nobody takes a lease
 * from a runner that is still beating: it is handed back first, or its runner
 * stops beating and loses it. PunkTown's server takes leases in a hosted crib
 * on the same terms. That is what keeps two computers from running one
 * critter, whatever each thinks the crib looks like.
 */
export const createLeasesRules = (root: RootFunctions): IFirestoreRulesModelConstructor => {
  const isRunner = call(root.isCribRunner, "cribId");
  const claimant = field<LeaseDocument>(incoming, "runner");
  const holder = field<LeaseDocument>(stored, "runner");
  const critter = `/databases/$(database)/documents/${collections.cribs}/$(cribId)/${collections.critters}/$(critterId)`;
  const claimantData = `get(${runnerPath(claimant)}).data`;
  const isClaim = allOf(
    isRunner,
    call(root.isLease, incoming),
    `${field<LeaseDocument>(incoming, "uid")} == ${signedInUid}`,
    `${field<RunnerDocument>(claimantData, "uid")} == ${signedInUid}`,
    isLiveRunner(claimant),
    stampedNow<LeaseDocument>("since"),
    `exists(${critter})`,
    `${fieldOr<CritterDocument>(`get(${critter}).data`, "home", "null")} == ${fieldOr<RunnerDocument>(claimantData, "home", "null")}`,
  );

  return class extends FirestoreRulesModel {
    override get path(): string {
      return `/${collections.leases}/{critterId}`;
    }

    override get(): Condition {
      return rule(isRunner);
    }

    override list(): Condition {
      return rule(isRunner);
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
          isRunner,
          anyOf(
            `${field<LeaseDocument>(stored, "uid")} == ${signedInUid}`,
            `!${isLiveRunner(holder)}`,
          ),
        ),
      );
    }
  };
};
