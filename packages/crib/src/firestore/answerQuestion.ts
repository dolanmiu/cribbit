import {
  collection,
  doc,
  type Firestore,
  getDocs,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from "firebase/firestore";

import {
  acornSettings,
  cribChildPath,
  type CritterDocument,
  type PermissionAnswer,
  type TaskState,
} from "@cribbit/models";

import { purseChange, purseOf, purseRef } from "./purse";
import { talliesOf, talliesRef, tallyChange } from "./tallies";
import { lackedByOlderTask } from "./taskWrites";

/** How a sample critter's task ends once someone answers it: handed in, unless it wasn't allowed. */
const sampleOutcome = (answer: PermissionAnswer): TaskState =>
  answer === "no" ? "failed" : "done";

/**
 * Answers what a critter's agent is waiting on someone to allow, but only the
 * question `questionId`, and only while nobody has answered it: the first
 * answer to land is the one the agent gets.
 *
 * A critter with no home is one of the sample household, with no agent to
 * pass the answer to, so its runner asked on the household's behalf and the
 * answer is the whole of the work: its waiting task ends with it, in the same
 * transaction, the way a real agent's terminal would end it. Work allowed is
 * work done, and earns the crib its acorns as the person `uid` who answered.
 */
export const answerQuestion = async (
  db: Firestore,
  cribId: string,
  critterId: string,
  questionId: string,
  answer: PermissionAnswer,
  uid: string,
): Promise<void> => {
  const ref = doc(db, cribChildPath(cribId, "critters", critterId));
  const waiting = await getDocs(
    query(
      collection(db, cribChildPath(cribId, "tasks")),
      where("critterId", "==", critterId),
      where("state", "==", "blocked"),
    ),
  );

  await runTransaction(db, async (transaction) => {
    const [critter, purse, tallies] = await Promise.all([
      transaction.get(ref),
      transaction.get(purseRef(db, cribId)),
      transaction.get(talliesRef(db, cribId)),
    ]);
    const { question, home } = (critter.data() ?? {}) as Partial<CritterDocument>;

    if (question?.id !== questionId || question.answer !== null) {
      return;
    }

    transaction.update(ref, { question: { ...question, answer } });

    if ((home ?? null) !== null) {
      return;
    }

    const outcome = sampleOutcome(answer);

    for (const task of waiting.docs) {
      transaction.update(task.ref, {
        ...lackedByOlderTask(task.data()),
        state: outcome,
        updatedAt: serverTimestamp(),
      });
    }

    // A write to the purse or the tallies names one task: a critter's first waiting task counts.
    const [earner] = waiting.docs;

    if (outcome === "done" && earner !== undefined) {
      transaction.set(
        purseRef(db, cribId),
        purseChange(purseOf(purse), acornSettings.perTask, "earned", earner.id, uid),
        { merge: true },
      );
      transaction.set(
        talliesRef(db, cribId),
        tallyChange(talliesOf(tallies), "done", earner.id, uid),
        { merge: true },
      );
    }
  });
};
