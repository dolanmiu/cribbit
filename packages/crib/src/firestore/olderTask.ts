import type { DocumentData } from "firebase/firestore";

import { olderTaskDefaults, type TaskDocument } from "@punktown/models";

/**
 * The fields added since the first tasks that a task stored before them
 * lacks, as `null`, so a write that changes it leaves it whole for the
 * rules' shape check.
 */
export const lackedByOlderTask = (stored: DocumentData | undefined): Partial<TaskDocument> => {
  return Object.fromEntries(
    Object.entries(olderTaskDefaults).filter(([key]) => !(key in (stored ?? {}))),
  );
};
