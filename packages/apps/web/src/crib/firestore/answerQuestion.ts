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
  cribChildPath,
  type CritterDocument,
  type PermissionAnswer,
  type TaskState,
} from "@cribbit/models";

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
 * transaction, the way a real agent's terminal would end it.
 */
export const answerQuestion = async (
  db: Firestore,
  cribId: string,
  critterId: string,
  questionId: string,
  answer: PermissionAnswer,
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
    const { question, home } = ((await transaction.get(ref)).data() ??
      {}) as Partial<CritterDocument>;

    if (question?.id !== questionId || question.answer !== null) {
      return;
    }

    transaction.update(ref, { question: { ...question, answer } });

    if ((home ?? null) === null) {
      for (const task of waiting.docs) {
        transaction.update(task.ref, {
          state: sampleOutcome(answer),
          updatedAt: serverTimestamp(),
        });
      }
    }
  });
};
