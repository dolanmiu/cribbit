import {
  deleteDoc,
  doc,
  type Firestore,
  increment,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  type Transaction,
  updateDoc,
  type WithFieldValue,
} from "firebase/firestore";

import {
  type AgentActivity,
  type AgentQuestion,
  cribChildPath,
  cribPath,
  type CritterDocument,
  type LarderDocument,
  type LeaseDocument,
  type MealDocument,
  type OrderDocument,
  type PetDocument,
  type RunnerDocument,
} from "@cribbit/models";

import { clockStopsAt, minuteAt } from "../clock";
import type { StoredOrder } from "../orders/order";
import { stockOf } from "../pets/petSupplies";
import type { RunnerDuty, RunnerIdentity } from "../runner/runnerDuties";
import type { StatusChange } from "../runner/taskQueue";
import { ownTimeZone } from "../timeZone";
import { petRef, stockFrom, suppliesChange, suppliesRef } from "./petStore";
import { clockOf, type StoredCrib } from "./readCrib";

type DutyOf<Type extends RunnerDuty["type"]> = Extract<RunnerDuty, { type: Type }>;

type DutyWrites = {
  readonly [Type in RunnerDuty["type"]]: (
    cribId: string,
    runner: RunnerIdentity,
    duty: DutyOf<Type>,
  ) => Promise<void>;
};

/**
 * What a computer writes to take its part in running a crib. Every kind of
 * runner shares these, so the rules see the same writes from a browser tab as
 * from the terminal app.
 */
export type RunnerWrites = {
  /** Carries out one thing `runnerDuties` says this computer should do for the crib. */
  perform(cribId: string, runner: RunnerIdentity, duty: RunnerDuty): Promise<void>;
  /** Stops running the crib here, which frees every critter the runner held. */
  stopRunner(cribId: string, runnerId: string): Promise<void>;
  /**
   * Changes what a held critter's agent is doing (`statusChange` works out the
   * write). Only its runner may, so the lease is checked in the same
   * transaction, as for every write that acts for a critter.
   */
  setStatus(cribId: string, runner: RunnerIdentity, change: StatusChange): Promise<void>;
  /**
   * Says what a held critter's agent is doing now, and the piece it's doing
   * it at through the crib's tools, if any, checking the lease first.
   */
  setActivity(
    cribId: string,
    runner: RunnerIdentity,
    critterId: string,
    activity: AgentActivity | null,
    workingAt: string | null,
  ): Promise<void>;
  /**
   * Puts what a held critter's agent is waiting on someone to allow where the
   * whole crib can answer it, checking the lease first. Write it after the
   * status, which clears it.
   */
  setQuestion(
    cribId: string,
    runner: RunnerIdentity,
    critterId: string,
    question: AgentQuestion,
  ): Promise<void>;
  /**
   * Says a held critter's agent has gone quiet, since `sinceMs` when its
   * runner last heard from it, or `null` once it speaks again, checking the
   * lease first.
   */
  setQuiet(
    cribId: string,
    runner: RunnerIdentity,
    critterId: string,
    sinceMs: number | null,
  ): Promise<void>;
};

/** Raised when a runner finds a critter it meant to act for has passed to another runner. */
class LeaseLost extends Error {
  constructor(critterId: string) {
    super(`Another runner now runs ${critterId}.`);
  }
}

/** Raised when what a meal was to be made with has gone from the larder since it was chosen. */
class LarderShort extends Error {
  constructor(critterId: string) {
    super(`The larder no longer has what ${critterId} meant to cook with.`);
  }
}

/** Raised when someone sent a critter somewhere else while its runner was setting it off. */
class OrderChanged extends Error {
  constructor(critterId: string) {
    super(`Someone has since sent ${critterId} to do something else.`);
  }
}

/**
 * The writes behind each runner duty. Anything that acts for a held critter
 * reads its lease in the same transaction first, so a runner that lost the
 * lease while its tab slept never writes over the runner that took it on.
 */
export const createRunnerWrites = (db: Firestore): RunnerWrites => {
  const runnerRef = (cribId: string, runnerId: string) =>
    doc(db, cribChildPath(cribId, "runners", runnerId));
  const leaseRef = (cribId: string, critterId: string) =>
    doc(db, cribChildPath(cribId, "leases", critterId));

  /**
   * Reads, in `transaction`, the order a critter waits on, and returns how to
   * record that `order` set off: only while it's still the order it was, so
   * one someone has since given in its place waits its turn. Reads come
   * before writes in a transaction, so this reads now and writes when called.
   */
  const settleOrder = async (
    transaction: Transaction,
    cribId: string,
    critterId: string,
    order: StoredOrder,
  ): Promise<() => void> => {
    const ref = doc(db, cribChildPath(cribId, "orders", critterId));
    const stored = (await transaction.get(ref)).data() as OrderDocument | undefined;

    if (
      stored?.startedAt !== null ||
      stored.furnitureId !== order.furnitureId ||
      stored.errand !== order.errand
    ) {
      throw new OrderChanged(critterId);
    }

    return () => transaction.update(ref, { startedAt: order.startedAt, minutes: order.minutes });
  };

  /** Runs `act` only while `runner` still holds the critter's lease. */
  const whileHolding = (
    cribId: string,
    runner: RunnerIdentity,
    critterId: string,
    act: (transaction: Transaction) => void | Promise<void>,
  ) =>
    runTransaction(db, async (transaction) => {
      const lease = (await transaction.get(leaseRef(cribId, critterId))).data() as
        | LeaseDocument
        | undefined;

      if (lease?.runner !== runner.id) {
        throw new LeaseLost(critterId);
      }

      await act(transaction);
    });

  /**
   * Updates a held critter. One stored before homes, activities, questions or
   * the pieces agents work at existed lacks them, and gets `null` written
   * with the change so it matches its schema again.
   */
  const updateHeld = (
    cribId: string,
    runner: RunnerIdentity,
    critterId: string,
    change: Partial<CritterDocument>,
    alongside?: (transaction: Transaction) => Promise<void>,
  ) => {
    const ref = doc(db, cribChildPath(cribId, "critters", critterId));

    return whileHolding(cribId, runner, critterId, async (transaction) => {
      const stored = (await transaction.get(ref)).data() as Partial<CritterDocument> | undefined;

      await alongside?.(transaction);
      transaction.update(ref, {
        activity: stored?.activity ?? null,
        question: stored?.question ?? null,
        workingAt: stored?.workingAt ?? null,
        quietSince: stored?.quietSince ?? null,
        ...change,
        home: stored?.home ?? null,
      });
    });
  };

  // A new status starts a new step, so what the agent was last doing, where,
  // or what it last asked, no longer stands.
  const changeStatus = (
    cribId: string,
    runner: RunnerIdentity,
    { critterId, status, needs }: StatusChange,
  ) =>
    updateHeld(cribId, runner, critterId, {
      status,
      needs,
      activity: null,
      question: null,
      workingAt: null,
      quietSince: null,
    });

  const writes: DutyWrites = {
    join: (cribId, runner) => {
      const now = serverTimestamp();
      const joining: WithFieldValue<RunnerDocument> = {
        uid: runner.uid,
        displayName: runner.displayName,
        kind: runner.kind,
        home: runner.home,
        capacity: runner.capacity,
        startedAt: now,
        heartbeatAt: now,
      };

      return setDoc(runnerRef(cribId, runner.id), joining);
    },

    heartbeat: (cribId, runner) =>
      updateDoc(runnerRef(cribId, runner.id), { heartbeatAt: serverTimestamp() }),

    // Kept on time, only the stamp moves, so the clock runs on without a jump.
    // Kept too late, it has already stopped, so it starts again from the minute
    // it stopped at and the time nobody was running the crib never passes. One
    // left at a speed there no longer is starts again too, at the speed it reads as.
    keepClock: (cribId) => {
      const ref = doc(db, cribPath(cribId));

      return runTransaction(db, async (transaction) => {
        const stored = (await transaction.get(ref)).data() as StoredCrib;
        const clock = clockOf(stored.clock);
        const now = serverTimestamp();
        const kept =
          Date.now() < clockStopsAt(clock) && stored.clock.speed === clock.speed
            ? { ...stored.clock, keptAt: now }
            : { minute: minuteAt(clock, Date.now()), speed: clock.speed, setAt: now, keptAt: now };

        transaction.update(ref, {
          clock: kept,
          hosting: stored.hosting ?? "local",
          timeZone: stored.timeZone ?? ownTimeZone(),
          taskLimitMinutes: stored.taskLimitMinutes ?? null,
          mergeOnAccept: stored.mergeOnAccept ?? false,
        });
      });
    },

    claim: (cribId, runner, { critterId }) => {
      const lease: WithFieldValue<LeaseDocument> = {
        runner: runner.id,
        uid: runner.uid,
        since: serverTimestamp(),
      };

      return setDoc(leaseRef(cribId, critterId), lease);
    },

    release: (cribId, runner, { critterId }) =>
      whileHolding(cribId, runner, critterId, (transaction) => {
        transaction.delete(leaseRef(cribId, critterId));
      }),

    checkpoint: (cribId, runner, { critterId, needs }) =>
      updateHeld(cribId, runner, critterId, { needs }),

    // The meal and the groceries it takes go in one write, as the rules ask,
    // with the critter's needs as they stand, so its last meal never has to
    // be replayed once this one writes over it. Food someone else's critter
    // took first leaves this one to choose again.
    cook: (cribId, runner, { critterId, meal, needs, order }) =>
      updateHeld(cribId, runner, critterId, { needs }, async (transaction) => {
        const setOff =
          order === null ? null : await settleOrder(transaction, cribId, critterId, order);
        const groceries = meal.with.map((kind) => doc(db, cribChildPath(cribId, "larder", kind)));
        const counts = await Promise.all(
          groceries.map(
            async (ref) =>
              ((await transaction.get(ref)).data() as LarderDocument | undefined)?.count ?? 0,
          ),
        );

        if (counts.some((count) => count < 1)) {
          throw new LarderShort(critterId);
        }

        const cooked: WithFieldValue<MealDocument> = {
          ...meal,
          cookedBy: runner.uid,
          cookedAt: serverTimestamp(),
        };

        transaction.set(doc(db, cribChildPath(cribId, "meals", critterId)), cooked);
        setOff?.();

        for (const ref of groceries) {
          transaction.update(ref, {
            count: increment(-1),
            change: { kind: "taken", id: critterId },
            changedBy: runner.uid,
            changedAt: serverTimestamp(),
          });
        }
      }),

    // The order and the critter's needs as they stand go in one write, so its
    // errand is never replayed from needs stored before it set off.
    setOff: (cribId, runner, { critterId, order, needs }) =>
      updateHeld(cribId, runner, critterId, { needs }, async (transaction) => {
        (await settleOrder(transaction, cribId, critterId, order))();
      }),

    dropOrder: (cribId, runner, { critterId, order }) =>
      whileHolding(cribId, runner, critterId, async (transaction) => {
        (await settleOrder(transaction, cribId, critterId, order))();
      }),

    forget: (cribId, _runner, { runnerId }) => deleteDoc(runnerRef(cribId, runnerId)),

    // A pet's meal and the food it eats go in one write, as the rules ask. A
    // pet someone fed since this runner looked, or food gone since, it leaves be.
    feedPet: (cribId, runner, { petId, food, minute, fedAt }) =>
      runTransaction(db, async (transaction) => {
        const pet = petRef(db, cribId, petId);
        const supplies = suppliesRef(db, cribId);
        const stored = (await transaction.get(pet)).data() as PetDocument | undefined;
        const stock = stockFrom(await transaction.get(supplies));

        if (stored === undefined || stored.fedAt !== fedAt || stockOf(stock, food) < 1) {
          return;
        }

        transaction.update(pet, {
          fedAt: minute,
          ate: food,
          changedBy: runner.uid,
          changedAt: serverTimestamp(),
        });
        transaction.set(supplies, suppliesChange({ [food]: -1 }, "eaten", petId, runner.uid), {
          merge: true,
        });
      }),

    ask: (cribId, runner, { critterId, question }) =>
      updateHeld(cribId, runner, critterId, { question }),

    settle: (cribId, runner, { change }) => changeStatus(cribId, runner, change),
  };

  return {
    // Each write takes its own kind of duty, which TypeScript cannot follow
    // through a lookup by `duty.type`.
    perform: (cribId, runner, duty) =>
      (
        writes[duty.type] as (
          cribId: string,
          runner: RunnerIdentity,
          duty: RunnerDuty,
        ) => Promise<void>
      )(cribId, runner, duty),

    // Removing the runner is enough to free every critter it held: a lease
    // whose runner is gone is anybody's to take over.
    stopRunner: (cribId, runnerId) => deleteDoc(runnerRef(cribId, runnerId)),

    setStatus: changeStatus,

    setActivity: (cribId, runner, critterId, activity, workingAt) =>
      updateHeld(cribId, runner, critterId, { activity, workingAt }),

    setQuestion: (cribId, runner, critterId, question) =>
      updateHeld(cribId, runner, critterId, { question }),

    setQuiet: (cribId, runner, critterId, sinceMs) =>
      updateHeld(cribId, runner, critterId, {
        quietSince: sinceMs === null ? null : Timestamp.fromMillis(sinceMs),
      }),
  };
};
