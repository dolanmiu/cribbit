import { Button } from "@cribbit/core/ui/components/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cribbit/core/ui/components/tooltip";
import { type TaskAsks, TaskForm } from "@cribbit/core/ui/critters/TaskForm";
import { knownAgents } from "@cribbit/crib/agents";

import type { Critter } from "../../../critters/critter";
import { CloseIcon, StopIcon, UndoIcon } from "../../HudIcon";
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

/** What a question to look into says on its row. */
const justLooking = "Just looking, changing nothing";
const openingPullRequest = "Opens a pull request when it's done";

/**
 * The selected critter's queue, and where to add to it. Anyone in the crib
 * can give any critter work; its agent picks it up in turn, wherever it runs.
 * A task no agent has started can be taken back; one under way can be
 * stopped, or its agent told something as it works, to change its course.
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
            <li className="task-row" data-state={row.state} key={row.id}>
              <span aria-hidden="true" className="task-row__dot" />
              <span
                className="task-row__title"
                title={[
                  row.from === null ? row.title : `${row.from} asked: ${row.title}`,
                  row.scout ? justLooking : null,
                  row.pullRequest ? openingPullRequest : null,
                  row.agent,
                  row.after,
                  row.undo,
                  row.merge,
                ]
                  .filter((line) => line !== null)
                  .join("\n")}
              >
                {row.from === null ? null : (
                  <span className="task-row__from">{`${row.from} asked`}</span>
                )}
                {row.scout ? <span className="task-row__from">{justLooking}</span> : null}
                {row.pullRequest ? (
                  <span className="task-row__from">{openingPullRequest}</span>
                ) : null}
                {row.agent === null ? null : <span className="task-row__from">{row.agent}</span>}
                {row.after === null ? null : <span className="task-row__from">{row.after}</span>}
                {row.undo === null ? null : <span className="task-row__from">{row.undo}</span>}
                {row.merge === null ? null : <span className="task-row__from">{row.merge}</span>}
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
              {row.canStop ? (
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Button
                        aria-label={`Stop "${row.title}"`}
                        className="task-row__withdraw"
                        onClick={() => onStop(row.id)}
                        size="icon-xs"
                        variant="ghost"
                      />
                    }
                  >
                    <StopIcon />
                  </TooltipTrigger>
                  <TooltipContent>Stop</TooltipContent>
                </Tooltip>
              ) : null}
              {row.canUndo ? (
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Button
                        aria-label={`Undo "${row.title}"`}
                        className="task-row__withdraw"
                        onClick={() => onUndo(row.id)}
                        size="icon-xs"
                        variant="ghost"
                      />
                    }
                  >
                    <UndoIcon />
                  </TooltipTrigger>
                  <TooltipContent>Undo its changes</TooltipContent>
                </Tooltip>
              ) : null}
            </li>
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
