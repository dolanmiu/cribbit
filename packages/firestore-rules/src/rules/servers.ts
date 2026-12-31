import { FirestoreRulesModel, type IFirestoreRulesModelConstructor } from "@firestore-rules/model";

import { collections, type ServerDocument } from "@punktown/models";

import { allOf, call, changesOnly, type Condition, incoming, rule, stampedNow } from "./conditions";
import type { RootFunctions } from "./rootFunctions";

/**
 * The roster of PunkTown's servers, which they share the hosted cribs out by.
 * Only the servers read or write it, and nobody else learns how many there
 * are. Each writes itself in, stamped with the server's time, and beats with
 * nothing but a fresh stamp. Any of them may clear one away, since a server
 * that dies leaves its entry behind, and they are all PunkTown's own.
 */
export const createServersRules = (root: RootFunctions): IFirestoreRulesModelConstructor => {
  const isServer = call(root.isServer);

  return class extends FirestoreRulesModel {
    override get path(): string {
      return `/${collections.servers}/{serverId}`;
    }

    override get(): Condition {
      return rule(isServer);
    }

    override list(): Condition {
      return rule(isServer);
    }

    override create(): Condition {
      return rule(
        allOf(
          isServer,
          call(root.isServerEntry, incoming),
          stampedNow<ServerDocument>("startedAt"),
          stampedNow<ServerDocument>("heartbeatAt"),
        ),
      );
    }

    override update(): Condition {
      return rule(
        allOf(
          isServer,
          changesOnly<ServerDocument>("heartbeatAt"),
          stampedNow<ServerDocument>("heartbeatAt"),
        ),
      );
    }

    override delete(): Condition {
      return rule(isServer);
    }
  };
};
