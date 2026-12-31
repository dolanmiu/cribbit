import { limits } from "./limits";
import type { DocumentSchema, Timestamp } from "./schema";

/**
 * What a runner is: a tab of the web app, the desktop app, the terminal app, or
 * one of PunkTown's servers running a hosted crib. They all take part the same
 * way; the kind says what one can run once agents need more than a browser.
 */
export const runnerKinds = ["browser", "desktop", "cli", "server"] as const;

export type RunnerKind = (typeof runnerKinds)[number];

/**
 * The Auth custom claim on PunkTown's own server account, the one that runs
 * hosted cribs. Nobody signing in with Google can carry it: only a custom
 * token minted with the project's own credentials can. So the rules take it
 * to mean the server, and let it run any crib whose owner chose hosting.
 */
export const serverClaim = "server";

/**
 * Every value that sets the pace of running a crib, in one place so each can
 * be tuned without hunting through the code. They trade cost against how
 * quickly the crib notices change: shorter intervals mean more Firestore
 * writes from every open tab, longer ones mean slower handovers and a clock
 * that runs on longer after everyone has left.
 *
 * The rules read `staleAfterSeconds`, so changing it needs the rules rebuilt
 * and deployed with the app. The rest are read only by runners. The values
 * depend on one another as each one's comment says, and `runner.test.ts`
 * checks they still do.
 */
export type RunnerSettings = {
  /**
   * How often a runner writes its heartbeat. Each beat is a write every other
   * tab reads, so this is most of what an open crib costs. It must be well
   * inside `staleAfterSeconds`, or a live runner would be counted as gone.
   */
  readonly heartbeatSeconds: number;
  /**
   * How long after its last heartbeat a runner stops counting, by the server's
   * clock. Its critters are only taken over after this, so it is how long a
   * crashed tab's critters wait. Browsers slow the timers of hidden tabs to
   * about once a minute, so it has to outlast a minute and then some, or a tab
   * in the background would keep losing its critters.
   */
  readonly staleAfterSeconds: number;
  /**
   * How long the clock runs on after a runner last kept it. This is how time
   * stops when everyone leaves: nobody is there to stop it, so it stops by
   * itself this long after the last stamp. It must outlast
   * `keepClockFallbackSeconds`, so the clock never stops while anyone is still
   * running the crib.
   */
  readonly clockLapseSeconds: number;
  /**
   * How old the clock's stamp grows before the first runner to arrive moves it
   * on. Only one runner keeps the clock, so the crib pays for one write per
   * interval however many people are in it.
   */
  readonly keepClockSeconds: number;
  /**
   * How old the stamp grows before any other runner steps in to keep it,
   * which only happens once the first has gone quiet. It sits between
   * `keepClockSeconds` and `clockLapseSeconds`, so the others wait for the
   * first but still catch the clock before it stops.
   */
  readonly keepClockFallbackSeconds: number;
  /**
   * How long a runner may be gone before its record is deleted. Every tab
   * that opens the crib leaves one, and every tab reads them all, so they are
   * cleared away rather than left to pile up. It is well past
   * `staleAfterSeconds`, so a laptop waking from a short sleep finds itself
   * still there.
   */
  readonly forgetAfterSeconds: number;
  /**
   * How far a critter's saved needs may fall behind the clock, in meadow
   * minutes, before its runner saves them afresh. Every player replays needs
   * from the last save, so this bounds that replay; saving more often only
   * adds writes, since replaying a few hours is cheap.
   */
  readonly checkpointEveryMinutes: number;
  /**
   * How often a runner looks over its duties when nothing in the crib has
   * changed. Changes are acted on at once; this tick is how a runner notices
   * the passing of time, such as another runner going quiet. It costs no
   * writes by itself, only a little arithmetic.
   */
  readonly dutyTickSeconds: number;
  /**
   * How many critters a browser tab offers to run at once. Critters are shared
   * out in proportion to what each runner offers, so a computer that offers
   * more takes more, and critters past everyone's total wait for room.
   */
  readonly browserCapacity: number;
  /**
   * How many critters the terminal app offers to run: the one that lives in
   * the checkout it was started in. More than one terminal open in the same
   * checkout share that critter out like any other runners, so the spare
   * ones wait.
   */
  readonly terminalCapacity: number;
  /**
   * How many critters PunkTown's server offers to run in each hosted crib: as
   * many as a crib can hold, since nobody else runs a hosted crib's critters.
   */
  readonly serverCapacity: number;
  /**
   * The least time between two writes of what a critter's agent is doing. A
   * busy agent changes what it's doing every few seconds; writing each change
   * would cost a write apiece and send its critter dashing about the yard. So
   * the runner writes the latest at most this often, which leaves the critter
   * time to walk somewhere and get on with it.
   */
  readonly activityEverySeconds: number;
  /**
   * How long an agent at work may say nothing before its runner calls it
   * quiet, for the household to look in or stop it. Long enough that a slow
   * build or a long think doesn't raise it, short enough that a hung agent
   * doesn't hold its critter for the afternoon.
   */
  readonly quietAfterSeconds: number;
};

export const runnerSettings: RunnerSettings = {
  heartbeatSeconds: 20,
  staleAfterSeconds: 90,
  clockLapseSeconds: 120,
  keepClockSeconds: 30,
  keepClockFallbackSeconds: 60,
  forgetAfterSeconds: 10 * 60,
  checkpointEveryMinutes: 6 * 60,
  dutyTickSeconds: 5,
  browserCapacity: 8,
  terminalCapacity: 1,
  serverCapacity: 100,
  activityEverySeconds: 8,
  quietAfterSeconds: 10 * 60,
};

/**
 * One computer running a crib, under `cribs/{cribId}/runners/{runnerId}`.
 * Every copy of PunkTown open on a local crib is a runner; the critters are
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
  /**
   * The home it runs critters for, or `null` for a browser tab, which runs the
   * critters with no home. A runner only ever runs critters with its own home.
   */
  readonly home: string | null;
  /** How many critters it will run at once, such as `runnerSettings.browserCapacity`. */
  readonly capacity: number;
  readonly startedAt: Timestamp;
  readonly heartbeatAt: Timestamp;
};

export const runnerSchema: DocumentSchema<RunnerDocument> = {
  uid: { kind: "string", maxLength: limits.id },
  displayName: { kind: "string", maxLength: limits.displayName },
  kind: { kind: "oneOf", values: runnerKinds },
  home: { kind: "string", maxLength: limits.id, nullable: true },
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
