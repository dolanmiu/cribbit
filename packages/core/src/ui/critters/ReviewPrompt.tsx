import { type FormEvent, type ReactNode, useId, useState } from "react";

import { Button } from "@punktown/core/ui/components/button";
import { Input } from "@punktown/core/ui/components/input";
import { limits, type ReviewVerdict } from "@punktown/models";

import "./reviewPrompt.css";

/** The finished task being looked over, as the prompt shows it. */
export type ReviewedTask = {
  readonly title: string;
  /** Whether its agent finished it, or it stopped short. */
  readonly finished: boolean;
  /** What its agent said it did, or why it stopped. */
  readonly report: string;
  /** What the work cost, in words, such as "12 min, 48k tokens, and $0.84"; left out if unknown. */
  readonly spent?: string | null;
  /** Whether accepting it merges its pull request too; left out when it doesn't. */
  readonly merges?: boolean;
};

type ReviewPromptProps = {
  critterName: string;
  task: ReviewedTask;
  /** How much more of its work waits to be looked over after this. */
  more: number;
  /** What the work left in the world, such as a pull request, under what its agent said. */
  keepsakes?: ReactNode;
  /**
   * Gives the verdict, with the title of the follow-up for work sent back
   * (`null` for work that stands). It rejects when the crib turned it down.
   */
  onReview: (verdict: ReviewVerdict, followUp: string | null) => Promise<void>;
};

/** What each button says, for work that finished and work that stopped short. */
const wording = {
  finished: {
    heading: (name: string) => `${name} finished`,
    accept: "Looks good",
    send: "Send back",
    ask: "What's left to do?",
  },
  stopped: {
    heading: (name: string) => `${name} didn't finish`,
    accept: "Let it go",
    send: "Try again",
    ask: "Anything to add?",
  },
} as const;

/**
 * Finished work, brought to whoever is looking: the task, what its agent said
 * it did, and a verdict. Reading and judging an agent's work is part of the
 * job, so it waits for someone, and it can stand or go back to its critter
 * with what's left to do. Anyone in the crib can look it over; the first
 * verdict to land decides.
 *
 * Work sent back needs saying what's left, since its agent starts afresh.
 * Work that stopped short can simply be tried again, as it was asked.
 */
export const ReviewPrompt = ({
  critterName,
  task,
  more,
  keepsakes,
  onReview,
}: ReviewPromptProps) => {
  const titleId = useId();
  const words = task.finished ? wording.finished : wording.stopped;
  const [sendingBack, setSendingBack] = useState(false);
  const [followUp, setFollowUp] = useState("");
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const note = followUp.trim();

  const review = (verdict: ReviewVerdict): void => {
    setSending(true);
    setFailed(false);
    onReview(verdict, verdict === "accepted" ? null : note === "" ? task.title : note)
      .catch(() => setFailed(true))
      .finally(() => setSending(false));
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();

    if (note !== "" || !task.finished) {
      review("returned");
    }
  };

  return (
    <section aria-labelledby={titleId} className="review-prompt">
      <header className="review-prompt__header">
        <h3 className="review-prompt__title" id={titleId}>
          {words.heading(critterName)}
        </h3>
        {more > 0 && <span className="review-prompt__more">{`${more} more to look over`}</span>}
      </header>
      <p className="review-prompt__task">{task.title}</p>
      <div
        aria-label="What its agent said"
        className="review-prompt__report"
        role="region"
        // A long report scrolls, so it must be reachable by keyboard.
        tabIndex={0}
      >
        {task.report}
      </div>
      {task.spent != null && <p className="review-prompt__spent">{`It took ${task.spent}.`}</p>}
      {keepsakes}
      {task.merges === true && !sendingBack && (
        <p className="review-prompt__note">{`“${words.accept}” merges its pull request too.`}</p>
      )}
      {sendingBack ? (
        <form
          aria-label={`${words.send}: ${task.title}`}
          className="review-prompt__follow-up"
          onSubmit={handleSubmit}
        >
          <Input
            aria-label={words.ask}
            autoComplete="off"
            autoFocus
            className="review-prompt__input"
            maxLength={limits.title}
            onChange={(event) => setFollowUp(event.target.value)}
            placeholder={words.ask}
            value={followUp}
          />
          <div className="review-prompt__verdicts">
            <Button
              className="review-prompt__verdict"
              disabled={sending || (task.finished && note === "")}
              type="submit"
            >
              {words.send}
            </Button>
            <Button
              className="review-prompt__verdict"
              disabled={sending}
              onClick={() => setSendingBack(false)}
              type="button"
              variant="outline"
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <div className="review-prompt__verdicts">
          <Button
            className="review-prompt__verdict"
            disabled={sending}
            onClick={() => review("accepted")}
          >
            {words.accept}
          </Button>
          <Button
            className="review-prompt__verdict"
            disabled={sending}
            onClick={() => setSendingBack(true)}
            variant="outline"
          >
            {words.send}
          </Button>
        </div>
      )}
      {failed && (
        <p className="review-prompt__note" role="alert">
          That didn't reach {critterName}. Try again.
        </p>
      )}
    </section>
  );
};
