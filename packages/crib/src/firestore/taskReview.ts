import {
  doc,
  type Firestore,
  runTransaction,
  serverTimestamp,
  type WithFieldValue,
} from "firebase/firestore";

import {
  cribChildPath,
  type CribDocument,
  cribPath,
  olderTaskDefaults,
  type ReviewVerdict,
  type TaskDocument,
} from "@cribbit/models";

import { lackedByOlderTask } from "./olderTask";
import { talliesOf, talliesRef, tallyChange } from "./tallies";

/** Someone's verdict on finished work, and the follow-up if they sent it back. */
export type TaskReviewing = {
  readonly verdict: ReviewVerdict;
  readonly uid: string;
  /** The task that takes the work up again, for work sent back; `null` otherwise. */
  readonly followUp: {
    readonly id: string;
    readonly title: string;
    readonly order: number;
  } | null;
};

const isOver = (state: TaskDocument["state"] | undefined): boolean =>
  state === "done" || state === "failed";

/**
 * Looks finished work over, once, as `TaskWrites.review` promises. Whether
 * the crib merges accepted work is read in the same transaction, so the ask
 * to merge follows the setting as it stands when the work is accepted.
 */
export const reviewTask =
  (db: Firestore) =>
  (cribId: string, taskId: string, { verdict, uid, followUp }: TaskReviewing): Promise<boolean> =>
    runTransaction(db, async (transaction) => {
      const ref = doc(db, cribChildPath(cribId, "tasks", taskId));
      const [task, tallies, crib] = await Promise.all([
        transaction.get(ref),
        transaction.get(talliesRef(db, cribId)),
        transaction.get(doc(db, cribPath(cribId))),
      ]);
      const stored = task.data() as Partial<TaskDocument> | undefined;

      if (
        stored === undefined ||
        !isOver(stored.state) ||
        (stored.report ?? null) === null ||
        (stored.review ?? null) !== null
      ) {
        return false;
      }

      const now = serverTimestamp();
      // Work let go after it stopped short is accepted too, but there's nothing to merge.
      const merges =
        verdict === "accepted" &&
        stored.state === "done" &&
        (stored.pullRequest ?? false) &&
        ((crib.data() as Partial<CribDocument> | undefined)?.mergeOnAccept ?? false);

      transaction.update(ref, {
        ...lackedByOlderTask(stored),
        review: { verdict, by: uid, at: now },
        ...(merges ? { merge: { by: uid, at: now, said: null } } : {}),
        updatedAt: now,
      });
      transaction.set(
        talliesRef(db, cribId),
        tallyChange(talliesOf(tallies), "lookedOver", taskId, uid),
        { merge: true },
      );

      if (verdict === "returned" && followUp !== null) {
        const next: WithFieldValue<TaskDocument> = {
          critterId: stored.critterId ?? null,
          title: followUp.title,
          state: "queued",
          order: followUp.order,
          createdBy: uid,
          createdAt: now,
          updatedAt: now,
          ...olderTaskDefaults,
          followUpOf: taskId,
          // Another try asks for the agent the work asked for, and is delivered as it was.
          agent: stored.agent ?? null,
          scout: stored.scout ?? false,
          pullRequest: stored.pullRequest ?? false,
        };

        transaction.set(doc(db, cribChildPath(cribId, "tasks", followUp.id)), next);
      }

      return true;
    });
