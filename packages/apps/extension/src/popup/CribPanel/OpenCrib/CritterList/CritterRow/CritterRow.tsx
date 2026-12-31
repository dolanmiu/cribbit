import { useId } from "react";

import { statusLabelOf, statusToneOf } from "@punktown/core/domain";
import { CritterPortrait } from "@punktown/core/ui/critters/CritterPortrait";
import { QuestionPrompt } from "@punktown/core/ui/critters/QuestionPrompt";
import { ReviewPrompt } from "@punktown/core/ui/critters/ReviewPrompt";
import { type TaskAsks, TaskForm } from "@punktown/core/ui/critters/TaskForm";
import { type QueuedTask, spendWords, type StoredCritter } from "@punktown/crib";
import { knownAgents } from "@punktown/crib/agents";
import type { AgentQuestion, PermissionAnswer, ReviewVerdict } from "@punktown/models";

import "./critterRow.css";

type CritterRowProps = {
  readonly critter: StoredCritter;
  /** The task it is on, or next to do, in a line. */
  readonly task: string;
  /** Whether critters that work for it are still at parts of its work. */
  readonly teamAtWork: boolean;
  /** What it is asking, while an answer can still reach it; `null` otherwise. */
  readonly question: AgentQuestion | null;
  /** The earliest of its finished work waiting to be looked over, and how much more; `null` for none. */
  readonly review: {
    readonly task: QueuedTask;
    readonly more: number;
    /** Whether accepting it merges its pull request too. */
    readonly merges: boolean;
  } | null;
  /** Whether its task line is open. */
  readonly open: boolean;
  readonly onToggle: () => void;
  readonly onQueue: (title: string, asks: TaskAsks) => Promise<void>;
  readonly onAnswer: (answer: PermissionAnswer) => Promise<void>;
  readonly onReview: (verdict: ReviewVerdict, followUp: string | null) => Promise<void>;
};

/**
 * One critter at a glance: who it is, what it's doing and its task, as the
 * meadow's caption says them. What it asks, and work it brings to look over,
 * show straight away, since that is what someone opens the popup for; the
 * line to give it work opens on asking.
 */
export const CritterRow = ({
  critter,
  task,
  teamAtWork,
  question,
  review,
  open,
  onToggle,
  onQueue,
  onAnswer,
  onReview,
}: CritterRowProps) => {
  const formId = useId();
  const glanced = { ...critter, toLookOver: review !== null, teamAtWork };

  return (
    <li className="critter-row" data-status={statusToneOf(glanced)}>
      <button
        aria-controls={formId}
        aria-expanded={open}
        className="critter-row__summary"
        onClick={onToggle}
        type="button"
      >
        <span className="critter-row__portrait" data-species={critter.species}>
          <CritterPortrait species={critter.species} />
          <span aria-hidden="true" className="critter-row__dot" />
        </span>
        <span className="critter-row__text">
          <span className="critter-row__name">
            {critter.name}
            <span className="critter-row__status">{statusLabelOf(glanced)}</span>
          </span>
          <span className="critter-row__task">{task}</span>
        </span>
      </button>
      {question !== null && (
        <QuestionPrompt critterName={critter.name} onAnswer={onAnswer} question={question} />
      )}
      {review !== null && (
        <ReviewPrompt
          critterName={critter.name}
          key={review.task.id}
          more={review.more}
          onReview={onReview}
          task={{
            title: review.task.title,
            finished: review.task.state === "done",
            report: review.task.report ?? "",
            spent: review.task.spent === null ? null : spendWords(review.task.spent),
            merges: review.merges,
          }}
        />
      )}
      <div hidden={!open} id={formId}>
        {open && <TaskForm agents={knownAgents} critterName={critter.name} onQueue={onQueue} />}
      </div>
    </li>
  );
};
