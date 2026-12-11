import { useId } from "react";

import { statusLabelOf } from "@cribbit/core/domain";
import { CritterPortrait } from "@cribbit/core/ui/critters/CritterPortrait";
import { QuestionPrompt } from "@cribbit/core/ui/critters/QuestionPrompt";
import { TaskForm } from "@cribbit/core/ui/critters/TaskForm";
import type { StoredCritter } from "@cribbit/crib";
import type { AgentQuestion, PermissionAnswer } from "@cribbit/models";

import "./critterRow.css";

type CritterRowProps = {
  readonly critter: StoredCritter;
  /** The task it is on, or next to do, in a line. */
  readonly task: string;
  /** What it is asking, while an answer can still reach it; `null` otherwise. */
  readonly question: AgentQuestion | null;
  /** Whether its task line is open. */
  readonly open: boolean;
  readonly onToggle: () => void;
  readonly onQueue: (title: string) => Promise<void>;
  readonly onAnswer: (answer: PermissionAnswer) => Promise<void>;
};

/**
 * One critter at a glance: who it is, what it's doing and its task, as the
 * meadow's caption says them. What it asks shows straight away, since that is
 * what someone opens the popup for; the line to give it work opens on asking.
 */
export const CritterRow = ({
  critter,
  task,
  question,
  open,
  onToggle,
  onQueue,
  onAnswer,
}: CritterRowProps) => {
  const formId = useId();

  return (
    <li className="critter-row" data-status={critter.status}>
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
            <span className="critter-row__status">{statusLabelOf(critter)}</span>
          </span>
          <span className="critter-row__task">{task}</span>
        </span>
      </button>
      {question !== null && (
        <QuestionPrompt critterName={critter.name} onAnswer={onAnswer} question={question} />
      )}
      <div hidden={!open} id={formId}>
        {open && <TaskForm critterName={critter.name} onQueue={onQueue} />}
      </div>
    </li>
  );
};
