import {
  type ClockSpeed,
  type CribDocument,
  type CritterDocument,
  type FurnitureDocument,
  isGrocery,
  type LarderDocument,
  type LeaseDocument,
  type MeadowClock,
  type MealDocument,
  type olderTaskDefaults,
  type OrderDocument,
  type RunnerDocument,
  type TaskDocument,
} from "@punktown/models";

import type { Larder } from "../food/larder";
import type { StoredMeal } from "../food/meal";
import type { StoredOrder } from "../orders/order";
import type {
  QueuedTask,
  RunningCrib,
  SharedClock,
  StandingPiece,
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
 * A stored document as either Firestore SDK hands it back: the full one,
 * which the meadow and the terminal watch the crib with, or the lite one,
 * which reads over plain requests and so works in the extension's background,
 * where the full one's live connection can't. Both give its id and its data.
 */
export type StoredSnapshot = {
  readonly id: string;
  data(options?: typeof estimate): unknown;
};

/**
 * A crib as it may be stored. Cribs founded before `hosting`, `timeZone`,
 * `taskLimitMinutes`, `mergeOnAccept` and the clock's `keptAt` existed lack
 * them: they read as local, in no time zone yet, with no limit on a task, not
 * merging accepted work, and a clock last kept when it was set, and a runner
 * adds them the first time it keeps the clock
 * (`hosting` and `timeZone` the owner's alone). A clock last set to the fast
 * speed there once was reads as playing. Drop this once no such crib is left.
 */
export type StoredCrib = Omit<
  CribDocument,
  "hosting" | "timeZone" | "taskLimitMinutes" | "mergeOnAccept" | "clock"
> &
  Partial<Pick<CribDocument, "hosting" | "timeZone" | "taskLimitMinutes" | "mergeOnAccept">> & {
    readonly clock: Omit<MeadowClock, "keptAt" | "speed"> &
      Partial<Pick<MeadowClock, "keptAt">> & { readonly speed: ClockSpeed | "fast" };
  };

export const clockOf = ({ minute, speed, setAt, keptAt }: StoredCrib["clock"]): SharedClock => {
  return {
    minute,
    speed: speed === "fast" ? "play" : speed,
    setAtMs: setAt.toMillis(),
    keptAtMs: (keptAt ?? setAt).toMillis(),
  };
};

/** What the crib document itself contributes to the running crib. */
export const cribOf = (
  stored: StoredCrib,
): Pick<
  RunningCrib,
  "name" | "ownerUid" | "hosting" | "clock" | "timeZone" | "taskLimitMinutes" | "mergeOnAccept"
> => {
  return {
    name: stored.name,
    ownerUid: stored.ownerUid,
    hosting: stored.hosting ?? "local",
    clock: clockOf(stored.clock),
    timeZone: stored.timeZone ?? null,
    taskLimitMinutes: stored.taskLimitMinutes ?? null,
    mergeOnAccept: stored.mergeOnAccept ?? false,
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
 * activity, a question, a piece it works at, an errand or a quiet spell, as critters
 * stored before those existed are. Those read as doing nothing in
 * particular, asking nothing, at their desks and not gone quiet. Drop
 * this once no such critter is left.
 */
type AddedCritterField = "activity" | "question" | "workingAt" | "errand" | "quietSince";

type OlderCritter = Omit<Homeless<CritterDocument>, AddedCritterField> &
  Partial<Pick<CritterDocument, AddedCritterField>>;

/** A critter without its runner, which comes from its lease, or its meal and order, which are kept apart. */
export const critterOf = (
  snapshot: StoredSnapshot,
): Omit<StoredCritter, "runner" | "meal" | "order"> => {
  const { name, species, home, status, activity, question, workingAt, errand, quietSince, needs } =
    snapshot.data() as OlderCritter;

  return {
    id: snapshot.id,
    name,
    species,
    home: home ?? null,
    status,
    activity: activity ?? null,
    question: question ?? null,
    workingAt: workingAt ?? null,
    errand: errand ?? null,
    quietSinceMs: quietSince?.toMillis() ?? null,
    needs,
  };
};

/**
 * A task as stored, which lacks what reviews added if it was stored before
 * them, and who queued it if it was stored before agents could.
 */
type AddedTaskField = keyof typeof olderTaskDefaults;

type StoredTask = Omit<TaskDocument, AddedTaskField> & Partial<Pick<TaskDocument, AddedTaskField>>;

export const taskOf = (snapshot: StoredSnapshot): QueuedTask => {
  const {
    critterId,
    title,
    state,
    order,
    updatedAt,
    report,
    review,
    followUpOf,
    queuedBy,
    partOf,
    instructions,
    message,
    stop,
    after,
    spent,
    agent,
    scout,
    pullRequest,
    undo,
    merge,
    session,
  } = snapshot.data(estimate) as StoredTask;

  return {
    id: snapshot.id,
    critterId,
    title,
    state,
    order,
    updatedAtMs: updatedAt.toMillis(),
    report: report ?? null,
    review:
      review == null
        ? null
        : { verdict: review.verdict, by: review.by, atMs: review.at.toMillis() },
    followUpOf: followUpOf ?? null,
    queuedBy: queuedBy ?? null,
    partOf: partOf ?? null,
    instructions: instructions ?? null,
    message:
      message == null
        ? null
        : { id: message.id, text: message.text, by: message.by, atMs: message.at.toMillis() },
    stop: stop == null ? null : { by: stop.by, atMs: stop.at.toMillis() },
    after: after ?? [],
    spent: spent ?? null,
    agent: agent ?? null,
    scout: scout ?? false,
    pullRequest: pullRequest ?? false,
    undo: undo == null ? null : { by: undo.by, atMs: undo.at.toMillis(), said: undo.said },
    merge: merge == null ? null : { by: merge.by, atMs: merge.at.toMillis(), said: merge.said },
    session: session ?? null,
  };
};

export const runnerOf = (snapshot: StoredSnapshot): StoredRunner => {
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
export const holderOf = (snapshot: StoredSnapshot): [string, string] => {
  return [snapshot.id, (snapshot.data() as LeaseDocument).runner];
};

/** A piece of furniture, as running the crib needs it: what it is and where it stands. */
export const pieceOf = (snapshot: StoredSnapshot): StandingPiece => {
  const { kind, at, rotation, storey = 0 } = snapshot.data() as FurnitureDocument;

  return {
    id: snapshot.id,
    kind,
    at: { x: at.x, z: at.z },
    rotation,
    ...(storey > 0 ? { storey } : {}),
  };
};

/** The meal a critter last made, under the critter's id. */
export const mealOf = (snapshot: StoredSnapshot): [string, StoredMeal] => {
  const { dish, with: groceries, startedAt } = snapshot.data() as MealDocument;

  return [snapshot.id, { dish, with: groceries, startedAt }];
};

/** What someone last sent a critter to do, under the critter's id. */
export const orderOf = (snapshot: StoredSnapshot): [string, StoredOrder] => {
  const { furnitureId, errand, startedAt, minutes } = snapshot.data() as OrderDocument;

  return [snapshot.id, { furnitureId, errand, startedAt, minutes }];
};

/**
 * How much of each grocery the crib has. A grocery this build doesn't sell,
 * ordered from a newer one, is left out rather than kept as something it isn't.
 */
export const larderOf = (docs: readonly StoredSnapshot[]): Larder => {
  return Object.fromEntries(
    docs
      .filter(({ id }) => isGrocery(id))
      .map((snapshot) => [snapshot.id, (snapshot.data() as LarderDocument).count]),
  ) as Larder;
};
