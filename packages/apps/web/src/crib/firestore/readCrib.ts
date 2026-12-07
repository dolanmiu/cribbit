import type { DocumentSnapshot } from "firebase/firestore";

import type {
  CribDocument,
  CritterDocument,
  LeaseDocument,
  MeadowClock,
  PlanDocument,
  RunnerDocument,
  TaskDocument,
} from "@cribbit/models";

import { type BuildPlan, emptyPlan } from "../../building/plan/buildPlan";
import type {
  CribSnapshot,
  QueuedTask,
  SharedClock,
  StoredCritter,
  StoredRunner,
} from "../cribSnapshot";

/**
 * Pending server timestamps read as the local clock's best guess, so a clock
 * someone has just set runs on at once, and a runner that has just beaten
 * counts as live, rather than either waiting for the server.
 */
export const estimate = { serverTimestamps: "estimate" } as const;

/**
 * A crib as it may be stored. Cribs founded before `hosting` and the clock's
 * `keptAt` existed lack both: they read as local, with a clock last kept when
 * it was set, and the owner's runner adds the two the first time it keeps the
 * clock. Drop this once no such crib is left.
 */
export type StoredCrib = Omit<CribDocument, "hosting" | "clock"> &
  Partial<Pick<CribDocument, "hosting">> & {
    readonly clock: Omit<MeadowClock, "keptAt"> & Partial<Pick<MeadowClock, "keptAt">>;
  };

export function clockOf({ minute, speed, setAt, keptAt }: StoredCrib["clock"]): SharedClock {
  return { minute, speed, setAtMs: setAt.toMillis(), keptAtMs: (keptAt ?? setAt).toMillis() };
}

/** What the crib document itself contributes to the snapshot. */
export function cribOf(stored: StoredCrib): Pick<CribSnapshot, "ownerUid" | "hosting" | "clock"> {
  return {
    ownerUid: stored.ownerUid,
    hosting: stored.hosting ?? "local",
    clock: clockOf(stored.clock),
  };
}

export function planOf(stored: PlanDocument | undefined): BuildPlan {
  return stored === undefined
    ? emptyPlan
    : {
        nodes: stored.nodes,
        walls: stored.walls,
        openings: stored.openings,
        nextId: stored.nextId,
      };
}

/** A critter without its runner, which comes from its lease. */
export function critterOf(snapshot: DocumentSnapshot): Omit<StoredCritter, "runner"> {
  const { name, species, status, needs } = snapshot.data() as CritterDocument;

  return { id: snapshot.id, name, species, status, needs };
}

export function taskOf(snapshot: DocumentSnapshot): QueuedTask {
  const { critterId, title, state, order } = snapshot.data() as TaskDocument;

  return { id: snapshot.id, critterId, title, state, order };
}

export function runnerOf(snapshot: DocumentSnapshot): StoredRunner {
  const { uid, displayName, kind, capacity, startedAt, heartbeatAt } = snapshot.data(
    estimate,
  ) as RunnerDocument;

  return {
    id: snapshot.id,
    uid,
    displayName,
    kind,
    capacity,
    startedAtMs: startedAt.toMillis(),
    heartbeatAtMs: heartbeatAt.toMillis(),
  };
}

/** The runner holding each critter's lease, by the critter's id. */
export function holderOf(snapshot: DocumentSnapshot): [string, string] {
  return [snapshot.id, (snapshot.data() as LeaseDocument).runner];
}
