import type { AgentStatus } from "@cribbit/core/domain";
import type {
  ClockSpeed,
  CribHosting,
  CritterSpecies,
  RunnerKind,
  StoredNeeds,
  TaskState,
} from "@cribbit/models";

import type { BuildPlan } from "../building/plan/buildPlan";
import type { BuildAction } from "../building/plan/buildPlanReducer";
import type { RunnerDuty, RunnerIdentity } from "./runner/runnerDuties";

/**
 * The meadow clock as the crib shares it: the minute it read when someone last
 * set it, and when that was by the real clock. Every player works out the time
 * from this, so nothing writes as the minutes pass. It runs until a little
 * after `keptAtMs`, the last time a running computer said it was still running.
 */
export type SharedClock = {
  readonly minute: number;
  readonly speed: ClockSpeed;
  readonly setAtMs: number;
  readonly keptAtMs: number;
};

/** A critter as stored, with its needs as they stood at some meadow minute. */
export type StoredCritter = {
  readonly id: string;
  readonly name: string;
  readonly species: CritterSpecies;
  readonly status: AgentStatus;
  readonly needs: StoredNeeds;
  /** The runner holding its lease, which may since have stopped beating; `null` if none. */
  readonly runner: string | null;
};

/** A computer running the crib, as its last heartbeat left it. */
export type StoredRunner = {
  readonly id: string;
  readonly uid: string;
  readonly displayName: string;
  readonly kind: RunnerKind;
  readonly capacity: number;
  readonly startedAtMs: number;
  readonly heartbeatAtMs: number;
};

/** A task in the crib's queue. */
export type QueuedTask = {
  readonly id: string;
  readonly critterId: string | null;
  readonly title: string;
  readonly state: TaskState;
  readonly order: number;
};

/** Everything the meadow shows of a crib, as its listeners last reported it. */
export type CribSnapshot = {
  readonly cribId: string;
  readonly ownerUid: string;
  readonly hosting: CribHosting;
  readonly clock: SharedClock;
  readonly runners: readonly StoredRunner[];
  readonly critters: readonly StoredCritter[];
  readonly tasks: readonly QueuedTask[];
  readonly plan: BuildPlan;
};

/** A crib with somebody living in it, which is all the meadow can show. */
export type InhabitedCrib = CribSnapshot & {
  readonly critters: readonly [StoredCritter, ...StoredCritter[]];
};

export function isInhabited(crib: CribSnapshot): crib is InhabitedCrib {
  return crib.critters.length > 0;
}

/** The clock as a player sets it; when it was set and kept is the server's to stamp. */
export type ClockSetting = Pick<SharedClock, "minute" | "speed">;

/**
 * Sets the crib's shared clock. Needs count meadow minutes, not real time, so
 * a new speed changes nothing about them and nothing else needs writing.
 */
export type SetClock = (clock: ClockSetting) => void;

/**
 * A crib open in the meadow, with the writes a player can make to it. Each
 * write comes back through the crib's listeners, for every player at once.
 */
export type OpenCrib = {
  readonly crib: InhabitedCrib;
  readonly setClock: SetClock;
  readonly editPlan: (action: BuildAction) => Promise<void>;
};

/**
 * Reading and writing a crib, behind a seam the meadow depends on instead of
 * Firestore. `firestoreCribStore` implements it; tests hand in a stand-in.
 */
export type CribStore = {
  /** The crib this person belongs to, founding one for them on their first visit. */
  openCrib(account: { uid: string; displayName: string; photoUrl: string | null }): Promise<string>;
  /** Calls back with the whole crib whenever any part of it changes; returns how to stop. */
  watch(
    cribId: string,
    onChange: (crib: CribSnapshot) => void,
    onError: (error: unknown) => void,
  ): () => void;
  /** Sets the shared clock, counting on from `clock.minute` as of now. */
  setClock(cribId: string, clock: ClockSetting): Promise<void>;
  /** Applies one building gesture to the stored plan, as a transaction. */
  editPlan(cribId: string, uid: string, action: BuildAction): Promise<void>;
  /** Carries out one thing `runnerDuties` says this computer should do for the crib. */
  perform(cribId: string, runner: RunnerIdentity, duty: RunnerDuty): Promise<void>;
  /** Stops running the crib here, which frees every critter the runner held. */
  stopRunner(cribId: string, runnerId: string): Promise<void>;
};
