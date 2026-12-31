import type { DocumentSchema, Timestamp } from "./schema";

/**
 * One of PunkTown's servers, under `servers/{serverId}`, for as long as it
 * runs. The servers share the hosted cribs out between themselves by who is
 * here, so each runs only its share rather than every crib, and more servers
 * mean less for each. A server is here while its `heartbeatAt` is recent, by
 * `runnerSettings`, as a runner is in a crib.
 */
export type ServerDocument = {
  readonly startedAt: Timestamp;
  readonly heartbeatAt: Timestamp;
};

export const serverSchema: DocumentSchema<ServerDocument> = {
  startedAt: { kind: "timestamp" },
  heartbeatAt: { kind: "timestamp" },
};
