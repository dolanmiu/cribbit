import { collection, type Firestore, getDocs } from "firebase/firestore/lite";

import type { AskingCrib } from "@cribbit/crib";
import { critterOf, holderOf, runnerOf } from "@cribbit/crib/firestore/read";
import { cribChildPath } from "@cribbit/models";

/**
 * Reads, once, which critters are asking and who runs them, which is all the
 * badge needs to count the questions an answer would still reach. The
 * background reads with Firestore's lite build, over plain requests, because
 * a service worker can't hold the full build's live connection open.
 */
export const readAskingCrib = async (db: Firestore, cribId: string): Promise<AskingCrib> => {
  const read = (name: "critters" | "runners" | "leases") =>
    getDocs(collection(db, cribChildPath(cribId, name)));
  const [critters, runners, leases] = await Promise.all([
    read("critters"),
    read("runners"),
    read("leases"),
  ]);
  const holders = new Map(leases.docs.map(holderOf));

  return {
    critters: critters.docs.map((snapshot) => ({
      ...critterOf(snapshot),
      runner: holders.get(snapshot.id) ?? null,
    })),
    runners: runners.docs.map(runnerOf),
  };
};
