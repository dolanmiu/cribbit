import { type TaskAsks, TaskForm } from "@punktown/core/ui/critters/TaskForm";
import { knownAgents } from "@punktown/crib/agents";

import type { Critter } from "../../../critters/critter";
import { TaskLine } from "./TaskLine/TaskLine";
import type { TaskList } from "./taskList";

import "./tasksPanel.css";

type TasksPanelProps = {
  critter: Critter;
  list: TaskList;
  /** Where the critter's agent runs, or `null` for a critter with no agent. */
  place: string | null;
  onQueue: (title: string, asks: TaskAsks) => Promise<void>;
  onWithdraw: (taskId: string) => void;
  /** Tells the agent of the task in hand something, and says whether it was left for it. */
  onTell: (taskId: string, text: string) => Promise<boolean>;
  onStop: (taskId: string) => void;
  /** Asks for finished work's changes to be taken back, on the computer that did it. */
  onUndo: (taskId: string) => void;
};

/**
 * The selected critter's queue, and where to add to it. Anyone in the crib
 * can give any critter work; its agent picks it up in turn, wherever it runs.
 * A task no agent has started can be taken back; one under way, or shared out
 * among the critter's team, can be stopped, or its agent told something, to
 * change its course.
 * Finished work's changes can be taken back, which the computer that did it
 * answers, saying what it put back.
 */
export const TasksPanel = ({
  critter,
  list,
  place,
  onQueue,
  onWithdraw,
  onTell,
  onStop,
  onUndo,
}: TasksPanelProps) => {
  const { inHand } = list;

  return (
    <div className="tasks-panel">
      <p className="critter-card__lede">
        {place ?? "A sample critter, so no agent picks these up"}
      </p>

      {list.rows.length === 0 ? (
        <p className="tasks-panel__empty">Nothing queued yet.</p>
      ) : (
        <ol className="tasks-panel__list">
          {list.rows.map((row) => (
            <TaskLine
              key={row.id}
              onStop={onStop}
              onUndo={onUndo}
              onWithdraw={onWithdraw}
              row={row}
            />
          ))}
        </ol>
      )}
      {list.unlisted > 0 && (
        <p className="tasks-panel__more">{`And ${list.unlisted} more waiting`}</p>
      )}
      {list.spent !== null && <p className="tasks-panel__more">{`So far, ${list.spent}`}</p>}

      <TaskForm
        agents={knownAgents}
        critterName={critter.name}
        key={critter.id}
        onQueue={onQueue}
        onTell={inHand === null ? undefined : (text) => onTell(inHand, text)}
      />
    </div>
  );
};
