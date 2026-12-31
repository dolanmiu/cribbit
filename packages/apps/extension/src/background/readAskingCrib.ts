import { collection, type Firestore, getDocs, query, where } from "firebase/firestore/lite";

import type { AskingCrib } from "@punktown/crib";
import { critterOf, holderOf, runnerOf, taskOf } from "@punktown/crib/firestore/read";
import { cribChildPath } from "@punktown/models";

/**
 * Reads, once, which critters are asking and who runs them, and the work
 * nobody has looked over yet, which is all the badge needs to count the
 * critters waiting on someone. Only tasks without a review are read, since a
 * crib's finished work piles up and the rest never counts. The background
 * reads with Firestore's lite build, over plain requests, because a service
 * worker can't hold the full build's live connection open. A critter's meal
 * never makes it wait on anyone, so meals aren't read.
 */
export const readAskingCrib = async (db: Firestore, cribId: string): Promise<AskingCrib> => {
  const read = (name: "critters" | "runners" | "leases") =>
    getDocs(collection(db, cribChildPath(cribId, name)));
  const [critters, runners, leases, unreviewed] = await Promise.all([
    read("critters"),
    read("runners"),
    read("leases"),
    getDocs(query(collection(db, cribChildPath(cribId, "tasks")), where("review", "==", null))),
  ]);
  const holders = new Map(leases.docs.map(holderOf));

  return {
    critters: critters.docs.map((snapshot) => ({
      ...critterOf(snapshot),
      runner: holders.get(snapshot.id) ?? null,
      meal: null,
      order: null,
    })),
    runners: runners.docs.map(runnerOf),
    tasks: unreviewed.docs.map(taskOf),
  };
};
