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
  acornSettings,
  cribChildPath,
  mainPurseId,
  type PurseChangeKind,
  type PurseDocument,
} from "@punktown/models";

/**
 * A crib's acorns as last heard, and whether its purse is stored yet. A crib
 * that has neither earned nor spent has none, and holds its starting acorns;
 * its first change writes the purse whole rather than moving a count that
 * isn't there.
 */
export type Purse = {
  readonly acorns: number;
  readonly stored: boolean;
};

/** A crib's acorns before it has earned or spent any. */
export const startingPurse: Purse = { acorns: acornSettings.starting, stored: false };

export const purseRef = (db: Firestore, cribId: string): DocumentReference => {
  return doc(db, cribChildPath(cribId, "purses", mainPurseId));
};

/** The purse a snapshot of it holds, or the starting acorns of a crib with none yet. */
export const purseOf = (snapshot: DocumentSnapshot): Purse => {
  return snapshot.exists()
    ? { acorns: (snapshot.data() as PurseDocument).acorns, stored: true }
    : startingPurse;
};

/** The purse as a change leaves it, for `set` with `merge` beside the change itself. */
export type PurseWrite = Omit<PurseDocument, "acorns" | "changedAt"> & {
  readonly acorns: number | FieldValue;
  readonly changedAt: FieldValue;
};

/**
 * Moves `purse` by `by` acorns, for `kind` of the task or piece `id`, as the
 * person `uid`. It goes in the same write as what earned or spent them, which
 * the rules check it against. A stored purse moves on the server, by `by`
 * from whatever it holds by then, so two players buying at once both pay.
 */
export const purseChange = (
  purse: Purse,
  by: number,
  kind: PurseChangeKind,
  id: string,
  uid: string,
): PurseWrite => {
  return {
    acorns: purse.stored ? increment(by) : purse.acorns + by,
    change: { kind, id },
    changedBy: uid,
    changedAt: serverTimestamp(),
  };
};
