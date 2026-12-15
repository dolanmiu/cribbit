import { Button } from "@cribbit/core/ui/components/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cribbit/core/ui/components/tooltip";
import { TaskForm } from "@cribbit/core/ui/critters/TaskForm";

import type { Critter } from "../../../critters/critter";
import { CloseIcon } from "../../HudIcon";
import type { TaskList } from "./taskList";

import "./tasksPanel.css";

type TasksPanelProps = {
  critter: Critter;
  list: TaskList;
  /** Where the critter's agent runs, or `null` for a critter with no agent. */
  place: string | null;
  onQueue: (title: string) => Promise<void>;
  onWithdraw: (taskId: string) => void;
};

/**
 * The selected critter's queue, and where to add to it. Anyone in the crib
 * can give any critter work; its agent picks it up in turn, wherever it runs.
 * A task no agent has started can be taken back.
 */
export const TasksPanel = ({ critter, list, place, onQueue, onWithdraw }: TasksPanelProps) => {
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
            <li className="task-row" data-state={row.state} key={row.id}>
              <span aria-hidden="true" className="task-row__dot" />
              <span
                className="task-row__title"
                title={row.from === null ? row.title : `${row.from} asked: ${row.title}`}
              >
                {row.from === null ? null : (
                  <span className="task-row__from">{`${row.from} asked`}</span>
                )}
                {row.title}
              </span>
              <span className="task-row__state">{row.label}</span>
              {row.canWithdraw ? (
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Button
                        aria-label={`Take back "${row.title}"`}
                        className="task-row__withdraw"
                        onClick={() => onWithdraw(row.id)}
                        size="icon-xs"
                        variant="ghost"
                      />
                    }
                  >
                    <CloseIcon />
                  </TooltipTrigger>
                  <TooltipContent>Take back</TooltipContent>
                </Tooltip>
              ) : null}
            </li>
          ))}
        </ol>
      )}
      {list.unlisted > 0 && (
        <p className="tasks-panel__more">{`And ${list.unlisted} more waiting`}</p>
      )}

      <TaskForm critterName={critter.name} key={critter.id} onQueue={onQueue} />
    </div>
  );
};
