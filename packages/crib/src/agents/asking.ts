import { type AgentQuestion, limits } from "@punktown/models";

import type { PermissionAnswer, PermissionQuestion } from "./agentTask";

/** How a question an agent asks is put to people, and what comes of it. */
type AskingOptions = {
  /** Shows the task and its critter waiting on someone. */
  readonly waiting: (taskId: string) => void;
  /** Shows them back at work. */
  readonly working: (taskId: string) => void;
  /** Asks in the crib, for anyone in the meadow to answer. */
  readonly setQuestion: (question: AgentQuestion) => void;
  /** Asks where the runner itself shows its work, or stops asking with `null`. */
  readonly showHere: (question: PermissionQuestion | null) => void;
  readonly say: (line: string) => void;
};

/**
 * Asking people whether an agent may do something. It's asked in the crib as
 * well as wherever the runner is, so anyone in the meadow can answer as well
 * as the person there, and the first answer counts.
 */
export const createAsking = (options: AskingOptions) => {
  let answering: {
    readonly id: string;
    readonly resolve: (answer: PermissionAnswer, inMeadow?: boolean) => void;
  } | null = null;

  return {
    ask: async (
      taskId: string,
      signal: AbortSignal,
      question: PermissionQuestion,
    ): Promise<PermissionAnswer> => {
      // Stopped while it waited its turn to ask, so there's nobody left to answer for.
      if (signal.aborted) {
        return "no";
      }

      const id = crypto.randomUUID();

      // The status goes first, since every status clears the question.
      options.waiting(taskId);
      options.setQuestion({
        id,
        action: question.action.slice(0, limits.action),
        detail: question.detail?.slice(0, limits.detail) ?? null,
        canOnce: question.canOnce,
        canAlways: question.canAlways,
        answer: null,
      });
      options.showHere(question);

      let inMeadow = false;
      // `null` for a task stopped while it asked, which nobody answered.
      const answer = await new Promise<PermissionAnswer | null>((resolve) => {
        answering = {
          id,
          resolve: (given, fromMeadow = false) => {
            inMeadow ||= fromMeadow;
            resolve(given);
          },
        };
        signal.addEventListener("abort", () => resolve(null), { once: true });
      });

      answering = null;
      options.showHere(null);
      options.say(
        answer === null
          ? `Stopped while asking: ${question.action}`
          : `${answer === "no" ? "Not allowed" : "Allowed"}${inMeadow ? " in the meadow" : ""}: ${question.action}`,
      );

      if (!signal.aborted) {
        options.working(taskId);
      }

      // The agent goes unanswered once the task stops, so what this says goes unused.
      return answer ?? "no";
    },

    /** Someone answered in the meadow: only this question's answer counts. */
    look: (question: AgentQuestion | null): void => {
      if (question?.answer != null && question.id === answering?.id) {
        answering.resolve(question.answer, true);
      }
    },

    /** Someone answered here, where the runner is. */
    answer: (answer: PermissionAnswer): void => answering?.resolve(answer),
  };
};
