import {
  doc,
  type Firestore,
  runTransaction,
  serverTimestamp,
  type WithFieldValue,
} from "firebase/firestore";

import { cribChildPath, type CritterDocument, needKinds, type NeedLevels } from "@cribbit/models";

import type { CheckoutCritter } from "../checkouts/checkoutCritter";
import { minuteAt } from "../clock";
import type { SharedClock } from "../runningCrib";

/** Where a new critter appears: near the middle of the lot, where the household gathers. */
const doorstep = { x: 0.5, z: 1.5 };

/** A newcomer arrives with every need comfortably met. */
const settledIn = 80;

/**
 * Moves a checkout's critter into the crib the first time a terminal or the
 * desktop app runs it. It is written only if it isn't there yet, so a critter someone has
 * since renamed keeps its name. Its needs start at the crib's current minute,
 * so they don't drain for all the time before it arrived.
 */
export const moveIn = async (
  db: Firestore,
  cribId: string,
  checkout: CheckoutCritter,
  clock: SharedClock,
): Promise<void> => {
  const ref = doc(db, cribChildPath(cribId, "critters", checkout.home));

  await runTransaction(db, async (transaction) => {
    if ((await transaction.get(ref)).exists()) {
      return;
    }

    const critter: WithFieldValue<CritterDocument> = {
      name: checkout.name,
      species: checkout.species,
      home: checkout.home,
      status: "complete",
      activity: null,
      question: null,
      workingAt: null,
      position: doorstep,
      needs: {
        levels: Object.fromEntries(needKinds.map((need) => [need, settledIn])) as NeedLevels,
        tending: null,
        minute: minuteAt(clock, Date.now()),
      },
      createdAt: serverTimestamp(),
    };

    transaction.set(ref, critter);
  });
};
