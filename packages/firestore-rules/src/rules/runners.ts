import { FirestoreRulesModel, type IFirestoreRulesModelConstructor } from "@firestore-rules/model";

import { collections, type RunnerDocument, runnerSettings } from "@punktown/models";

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

/** Rules source for a runner document in the crib being matched, by its id as source. */
export const runnerPath = (runnerId: string): string => {
  return `/databases/$(database)/documents/${collections.cribs}/$(cribId)/${collections.runners}/$(${runnerId})`;
};

/**
 * Whether the runner document `data` stopped beating more than
 * `staleAfterSeconds` ago by the server's clock. Every client judges liveness
 * the same way, but only this judgement counts, so a computer whose own clock
 * runs fast cannot decide a live runner is gone.
 */
export const heartbeatIsStale = (data: string): string => {
  return `${field<RunnerDocument>(data, "heartbeatAt")} < request.time - duration.value(${runnerSettings.staleAfterSeconds}, 's')`;
};

/** Whether `runnerId` (rules source) names a runner in this crib that is still beating. */
export const isLiveRunner = (runnerId: string): string => {
  const path = runnerPath(runnerId);

  return allOf(`exists(${path})`, `!(${heartbeatIsStale(`get(${path}).data`)})`);
};

/**
 * The computers running a crib. Each member writes only their own, stamping it
 * with the server's time on every heartbeat, and anyone may clear away one that
 * has stopped beating, since its owner is no longer there to. PunkTown's server
 * runs a hosted crib through a `server` runner, which nobody else may claim to
 * be. It may always take its own away, so it can leave a crib its owner has
 * just stopped hosting.
 */
export const createRunnersRules = (root: RootFunctions): IFirestoreRulesModelConstructor => {
  const isRunner = call(root.isCribRunner, "cribId");
  const isOwn = `${field<RunnerDocument>(stored, "uid")} == ${signedInUid}`;
  const kind = field<RunnerDocument>(incoming, "kind");

  return class extends FirestoreRulesModel {
    override get path(): string {
      return `/${collections.runners}/{runnerId}`;
    }

    override get(): Condition {
      return rule(isRunner);
    }

    override list(): Condition {
      return rule(isRunner);
    }

    override create(): Condition {
      return rule(
        allOf(
          anyOf(
            allOf(call(root.isCribMember, "cribId"), `${kind} != 'server'`),
            allOf(call(root.isHostingServer, "cribId"), `${kind} == 'server'`),
          ),
          call(root.isRunner, incoming),
          `${field<RunnerDocument>(incoming, "uid")} == ${signedInUid}`,
          stampedNow<RunnerDocument>("startedAt"),
          stampedNow<RunnerDocument>("heartbeatAt"),
        ),
      );
    }

    // A heartbeat, and nothing else.
    override update(): Condition {
      return rule(
        allOf(
          isRunner,
          isOwn,
          changesOnly<RunnerDocument>("heartbeatAt"),
          stampedNow<RunnerDocument>("heartbeatAt"),
        ),
      );
    }

    override delete(): Condition {
      return rule(
        anyOf(
          allOf(isRunner, anyOf(isOwn, heartbeatIsStale(stored))),
          allOf(call(root.isServer), isOwn),
        ),
      );
    }
  };
};
