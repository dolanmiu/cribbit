import {
  doc,
  type DocumentReference,
  type DocumentSnapshot,
  type FieldValue,
  type Firestore,
  increment,
  serverTimestamp,
} from "firebase/firestore";

import {
  cribChildPath,
  mainTalliesId,
  type TalliesDocument,
  type TallyKind,
  tallyKinds,
} from "@punktown/models";

import { startingTallies, type Tallies } from "../treasures/treasures";

export const talliesRef = (db: Firestore, cribId: string): DocumentReference => {
  return doc(db, cribChildPath(cribId, "tallies", mainTalliesId));
};

/** The tallies a snapshot of them holds, or none of each for a crib that has counted nothing. */
export const talliesOf = (snapshot: DocumentSnapshot): Tallies => {
  if (!snapshot.exists()) {
    return startingTallies;
  }

  const { done, lookedOver, change } = snapshot.data() as TalliesDocument;

  return { done, lookedOver, last: { kind: change.kind, taskId: change.id }, stored: true };
};

/** The tallies as a count leaves them, for `set` with `merge` beside what was counted. */
export type TalliesWrite = Omit<TalliesDocument, TallyKind | "changedAt"> &
  Partial<Record<TallyKind, number | FieldValue>> & {
    readonly changedAt: FieldValue;
  };

/**
 * Counts one `kind` for the task `taskId`, as the person `uid`. It goes in the
 * same write as the task's ending or review, which the rules check it
 * against. Stored tallies move on the server, by one from whatever they hold
 * by then, so two counted at once both count; a crib's first count writes
 * every tally, the others at none.
 */
export const tallyChange = (
  tallies: Tallies,
  kind: TallyKind,
  taskId: string,
  uid: string,
): TalliesWrite => {
  const counts = tallies.stored
    ? { [kind]: increment(1) }
    : Object.fromEntries(tallyKinds.map((each) => [each, (each === kind ? 1 : 0) + tallies[each]]));

  return {
    ...counts,
    change: { kind, id: taskId },
    changedBy: uid,
    changedAt: serverTimestamp(),
  };
};
