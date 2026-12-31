import { db } from "@punktown/crib/testing/fakeFirestore";

import type { CribSnapshot } from "../cribSnapshot";
import { createFirestoreCribStore } from "./firestoreCribStore";

/** Watches a crib through a fresh store, keeping everything it reports. */
export const watchCrib = (cribId: string) => {
  const store = createFirestoreCribStore(db);
  const seen: CribSnapshot[] = [];
  const errors: unknown[] = [];
  const stop = store.watch(
    cribId,
    (crib) => seen.push(crib),
    (error) => errors.push(error),
  );

  return { store, seen, errors, stop, latest: () => seen.at(-1) };
};
