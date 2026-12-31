import { doc, type Firestore, runTransaction } from "firebase/firestore/lite";

import {
  type AgentQuestion,
  cribChildPath,
  type CritterDocument,
  type PermissionAnswer,
} from "@punktown/models";

/**
 * The answers a notification offers to `question`, in the order of its
 * buttons: only those the agent offers, and never "Always allow", which is a
 * bigger yes than a notification should give. The popup offers every one.
 */
export const notificationAnswers = (
  question: Pick<AgentQuestion, "canOnce">,
): readonly PermissionAnswer[] => (question.canOnce ? ["once", "no"] : ["no"]);

/**
 * Answers a critter's question with the notification button pressed, as the
 * popup's answer does, over Firestore's lite build, since the background
 * can't hold the full one: only the question `questionId`, only while nobody
 * has answered it, and only with an answer its agent offers, so the first
 * answer to land is the one the agent gets. Only a critter with an agent is
 * answered here; a sample critter's answer is the whole of its work, which the
 * popup and the meadow do.
 */
export const answerFromNotification = async (
  db: Firestore,
  where: { readonly cribId: string; readonly critterId: string; readonly questionId: string },
  button: number,
): Promise<void> => {
  const ref = doc(db, cribChildPath(where.cribId, "critters", where.critterId));

  await runTransaction(db, async (transaction) => {
    const critter = await transaction.get(ref);
    const { question, home } = (critter.data() ?? {}) as Partial<CritterDocument>;

    if (question?.id !== where.questionId || question.answer !== null || (home ?? null) === null) {
      return;
    }

    const answer = notificationAnswers(question)[button];

    if (answer !== undefined) {
      transaction.update(ref, { question: { ...question, answer } });
    }
  });
};
