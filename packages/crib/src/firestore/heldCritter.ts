import {
  doc,
  type DocumentReference,
  type Firestore,
  runTransaction,
  type Transaction,
} from "firebase/firestore";

import { cribChildPath, type CritterDocument, type LeaseDocument } from "@punktown/models";

import type { RunnerIdentity } from "../runner/runnerDuties";

/** Raised when a runner finds a critter it meant to act for has passed to another runner. */
class LeaseLost extends Error {
  constructor(critterId: string) {
    super(`Another runner now runs ${critterId}.`);
  }
}

/** Writes made for a critter this computer runs, each checking that it still does. */
export type HeldWrites = {
  leaseRef(cribId: string, critterId: string): DocumentReference;
  /** Runs `act` only while `runner` still holds the critter's lease. */
  whileHolding(
    cribId: string,
    runner: RunnerIdentity,
    critterId: string,
    act: (transaction: Transaction) => void | Promise<void>,
  ): Promise<void>;
  /**
   * Updates a held critter. One stored before homes, activities, questions or
   * errands existed lacks them, and gets `null` written with the change so it
   * matches its schema again.
   */
  updateHeld(
    cribId: string,
    runner: RunnerIdentity,
    critterId: string,
    change: Partial<CritterDocument>,
    alongside?: (transaction: Transaction) => Promise<void>,
  ): Promise<void>;
};

/**
 * Makes the writes that act for a held critter. Each reads the lease in the
 * same transaction, so a runner that lost it while its computer slept never
 * writes over the runner that took the critter on.
 */
export const createHeldWrites = (db: Firestore): HeldWrites => {
  const leaseRef = (cribId: string, critterId: string) =>
    doc(db, cribChildPath(cribId, "leases", critterId));

  const whileHolding: HeldWrites["whileHolding"] = (cribId, runner, critterId, act) =>
    runTransaction(db, async (transaction) => {
      const lease = (await transaction.get(leaseRef(cribId, critterId))).data() as
        | LeaseDocument
        | undefined;

      if (lease?.runner !== runner.id) {
        throw new LeaseLost(critterId);
      }

      await act(transaction);
    });

  const updateHeld: HeldWrites["updateHeld"] = (cribId, runner, critterId, change, alongside) => {
    const ref = doc(db, cribChildPath(cribId, "critters", critterId));

    return whileHolding(cribId, runner, critterId, async (transaction) => {
      const stored = (await transaction.get(ref)).data() as Partial<CritterDocument> | undefined;

      await alongside?.(transaction);
      transaction.update(ref, {
        activity: stored?.activity ?? null,
        question: stored?.question ?? null,
        workingAt: stored?.workingAt ?? null,
        errand: stored?.errand ?? null,
        quietSince: stored?.quietSince ?? null,
        ...change,
        home: stored?.home ?? null,
      });
    });
  };

  return { leaseRef, whileHolding, updateHeld };
};
