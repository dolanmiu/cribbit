import { limits } from "./limits";
import type { DocumentSchema, Timestamp } from "./schema";

/**
 * What a runner is: a tab of the web app, the desktop app, the terminal app, or
 * one of Cribbit's servers running a hosted crib. They all take part the same
 * way; the kind says what one can run once agents need more than a browser.
 */
export const runnerKinds = ["browser", "desktop", "cli", "server"] as const;

export type RunnerKind = (typeof runnerKinds)[number];

/**
 * How often a runner says it is still there, and how long the crib waits before
 * it gives up on one. The rules and every runner judge liveness by these, so
 * they live here, where both read them.
 *
 * Browsers slow the timers of hidden tabs to about once a minute, so a runner
 * counts as gone only after `staleAfterSeconds`, which outlasts that, and the
 * clock runs on for `clockLapseSeconds` after its last stamp, which outlasts a
 * runner going quiet and another taking over the stamping.
 */
export const runnerTimings = {
  heartbeatSeconds: 20,
  staleAfterSeconds: 90,
  clockLapseSeconds: 120,
} as const;

/**
 * One computer running a crib, under `cribs/{cribId}/runners/{runnerId}`.
 * Every copy of Cribbit open on a local crib is a runner; the critters are
 * shared out between them through `leases`. A runner is alive while its
 * `heartbeatAt` is recent, so one that crashes or loses its connection simply
 * stops being counted, with nobody left to say so.
 */
export type RunnerDocument = {
  /** Whose computer it is. Only they write it, and only they act on its leases. */
  readonly uid: string;
  /** Who to name when the crib shows where a critter runs, copied from their account. */
  readonly displayName: string;
  readonly kind: RunnerKind;
  /** How many critters it will run at once. Critters are shared in proportion. */
  readonly capacity: number;
  readonly startedAt: Timestamp;
  readonly heartbeatAt: Timestamp;
};

export const runnerSchema: DocumentSchema<RunnerDocument> = {
  uid: { kind: "string", maxLength: limits.id },
  displayName: { kind: "string", maxLength: limits.displayName },
  kind: { kind: "oneOf", values: runnerKinds },
  capacity: { kind: "int", min: 1, max: limits.capacity },
  startedAt: { kind: "timestamp" },
  heartbeatAt: { kind: "timestamp" },
};

/**
 * Which runner runs a critter, under `cribs/{cribId}/leases/{critterId}`. Its
 * id is the critter's, so a critter has at most one, and only that runner
 * changes what the critter is doing. A lease lasts as long as its runner is
 * alive: there is nothing to renew, and a runner that goes quiet loses every
 * lease it held at once. Leases live beside the critters rather than inside
 * them, so handing one over never rewrites the critter everyone is watching.
 */
export type LeaseDocument = {
  readonly runner: string;
  /** The runner's owner, repeated so the rules can check a write without fetching the runner. */
  readonly uid: string;
  readonly since: Timestamp;
};

export const leaseSchema: DocumentSchema<LeaseDocument> = {
  runner: { kind: "string", maxLength: limits.id },
  uid: { kind: "string", maxLength: limits.id },
  since: { kind: "timestamp" },
};
