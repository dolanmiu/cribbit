import type { DocumentSnapshot } from "firebase/firestore";

import type {
  CribDocument,
  CritterDocument,
  LeaseDocument,
  MeadowClock,
  RunnerDocument,
  TaskDocument,
} from "@cribbit/models";

import type {
  QueuedTask,
  RunningCrib,
  SharedClock,
  StoredCritter,
  StoredRunner,
} from "../runningCrib";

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

export const clockOf = ({ minute, speed, setAt, keptAt }: StoredCrib["clock"]): SharedClock => {
  return { minute, speed, setAtMs: setAt.toMillis(), keptAtMs: (keptAt ?? setAt).toMillis() };
};

/** What the crib document itself contributes to the running crib. */
export const cribOf = (
  stored: StoredCrib,
): Pick<RunningCrib, "name" | "ownerUid" | "hosting" | "clock"> => {
  return {
    name: stored.name,
    ownerUid: stored.ownerUid,
    hosting: stored.hosting ?? "local",
    clock: clockOf(stored.clock),
  };
};

/**
 * A critter or runner as it may be stored. Those stored before homes existed
 * lack one, and read as having none. Drop this once no such critter is left.
 */
type Homeless<Document extends { readonly home: string | null }> = Omit<Document, "home"> &
  Partial<Pick<Document, "home">>;

/**
 * A critter as it may be stored: without a home, as above, or without an
 * activity or a question, as critters stored before those existed are. Those
 * read as doing nothing in particular and asking nothing. Drop this once no
 * such critter is left.
 */
type OlderCritter = Omit<Homeless<CritterDocument>, "activity" | "question"> &
  Partial<Pick<CritterDocument, "activity" | "question">>;

/** A critter without its runner, which comes from its lease. */
export const critterOf = (snapshot: DocumentSnapshot): Omit<StoredCritter, "runner"> => {
  const { name, species, home, status, activity, question, needs } =
    snapshot.data() as OlderCritter;

  return {
    id: snapshot.id,
    name,
    species,
    home: home ?? null,
    status,
    activity: activity ?? null,
    question: question ?? null,
    needs,
  };
};

export const taskOf = (snapshot: DocumentSnapshot): QueuedTask => {
  const { critterId, title, state, order, updatedAt } = snapshot.data(estimate) as TaskDocument;

  return { id: snapshot.id, critterId, title, state, order, updatedAtMs: updatedAt.toMillis() };
};

export const runnerOf = (snapshot: DocumentSnapshot): StoredRunner => {
  const { uid, displayName, kind, home, capacity, startedAt, heartbeatAt } = snapshot.data(
    estimate,
  ) as Homeless<RunnerDocument>;

  return {
    id: snapshot.id,
    uid,
    displayName,
    kind,
    home: home ?? null,
    capacity,
    startedAtMs: startedAt.toMillis(),
    heartbeatAtMs: heartbeatAt.toMillis(),
  };
};

/** The runner holding each critter's lease, by the critter's id. */
export const holderOf = (snapshot: DocumentSnapshot): [string, string] => {
  return [snapshot.id, (snapshot.data() as LeaseDocument).runner];
};
