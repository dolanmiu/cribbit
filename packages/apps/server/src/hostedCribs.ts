import { collection, type Firestore, onSnapshot, query, where } from "firebase/firestore";

import { collections, type CribDocument } from "@punktown/models";

const hosting: keyof CribDocument = "hosting";

/**
 * Calls back with the ids of every hosted crib now and whenever that changes,
 * and returns how to stop. An owner choosing hosting, or going back to their
 * own computers, shows up here at once, so the server starts or stops running
 * the crib without polling. The rules let the server list only these.
 */
export const watchHostedCribs = (
  db: Firestore,
  onChange: (cribIds: readonly string[]) => void,
  onError: (error: unknown) => void,
): (() => void) => {
  return onSnapshot(
    query(collection(db, collections.cribs), where(hosting, "==", "hosted")),
    (snapshot) => onChange(snapshot.docs.map(({ id }) => id)),
    onError,
  );
};
