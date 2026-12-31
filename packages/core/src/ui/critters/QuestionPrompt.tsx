import { useId, useState } from "react";

import { Button } from "@punktown/core/ui/components/button";
import type { AgentQuestion, PermissionAnswer } from "@punktown/models";

import "./questionPrompt.css";

type QuestionPromptProps = {
  critterName: string;
  question: AgentQuestion;
  onAnswer: (answer: PermissionAnswer) => Promise<void>;
};

/** The answers on offer, the gentlest first, each in the words its button says. */
const answers: readonly { readonly answer: PermissionAnswer; readonly label: string }[] = [
  { answer: "once", label: "Allow once" },
  { answer: "always", label: "Always allow" },
  { answer: "no", label: "Don't allow" },
];

/** Whether the agent offers `answer`, which only "Don't allow" always is. */
const offers = (question: AgentQuestion, answer: PermissionAnswer): boolean =>
  answer === "no" || (answer === "once" ? question.canOnce : question.canAlways);

/**
 * What a critter's agent is waiting on someone to allow, with the answers it
 * offers. Anyone in the crib can answer, from wherever they are, so a blocked
 * agent never sits waiting on one terminal nobody is looking at. The first
 * answer to land is the one the agent gets. Below the agent's own words for
 * the step is what would actually run, such as the command, since those
 * words can say anything.
 */
export const QuestionPrompt = ({ critterName, question, onAnswer }: QuestionPromptProps) => {
  const titleId = useId();
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);

  const answer = (chosen: PermissionAnswer): void => {
    setSending(true);
    setFailed(false);
    onAnswer(chosen)
      .catch(() => setFailed(true))
      .finally(() => setSending(false));
  };

  return (
    <section aria-labelledby={titleId} className="question-prompt">
      <h3 className="question-prompt__title" id={titleId}>
        {`${critterName} needs you`}
      </h3>
      <p className="question-prompt__ask">
        Its agent wants to: <strong className="question-prompt__action">{question.action}</strong>
      </p>
      {question.detail !== null && (
        <pre aria-label="What would run" className="question-prompt__detail">
          {question.detail}
        </pre>
      )}
      <div className="question-prompt__answers">
        {answers
          .filter(({ answer: each }) => offers(question, each))
          .map(({ answer: each, label }) => (
            <Button
              className="question-prompt__answer"
              disabled={sending}
              key={each}
              onClick={() => answer(each)}
              variant={each === "once" ? "default" : "outline"}
            >
              {label}
            </Button>
          ))}
      </div>
      {failed && (
        <p className="question-prompt__note" role="alert">
          That answer didn't reach {critterName}. Try again.
        </p>
      )}
    </section>
  );
};
