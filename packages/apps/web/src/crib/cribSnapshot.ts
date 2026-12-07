import type { AgentStatus } from "@cribbit/core/domain";
import type { ClockSpeed, CritterSpecies, StoredNeeds, TaskState } from "@cribbit/models";

import type { BuildPlan } from "../building/plan/buildPlan";
import type { BuildAction } from "../building/plan/buildPlanReducer";

/**
 * The meadow clock as the crib shares it: the minute it read when someone last
 * set it, and when that was by the real clock. Every player works out the time
 * from this, so nothing writes as the minutes pass.
 */
export type SharedClock = {
  readonly minute: number;
  readonly speed: ClockSpeed;
  readonly setAtMs: number;
};

/** A critter as stored, with its needs as they stood at some meadow minute. */
export type StoredCritter = {
  readonly id: string;
  readonly name: string;
  readonly species: CritterSpecies;
  readonly status: AgentStatus;
  readonly needs: StoredNeeds;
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
  readonly clock: SharedClock;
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

/** Sets the crib's shared clock, recording every critter's needs as they stand. */
export type SetClock = (
  clock: Omit<SharedClock, "setAtMs">,
  needs: Readonly<Record<string, StoredNeeds>>,
) => void;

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
  /**
   * Sets the shared clock, and records every critter's needs as they stand at
   * that minute, so nobody has to replay them from further back than this.
   */
  setClock(
    cribId: string,
    clock: Omit<SharedClock, "setAtMs">,
    needs: Readonly<Record<string, StoredNeeds>>,
  ): Promise<void>;
  /** Applies one building gesture to the stored plan, as a transaction. */
  editPlan(cribId: string, uid: string, action: BuildAction): Promise<void>;
};
