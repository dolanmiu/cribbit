import type { ReactNode } from "react";

import { Button } from "@punktown/core/ui/components/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@punktown/core/ui/components/tooltip";

import { CloseIcon, StopIcon, UndoIcon } from "../../../HudIcon";
import type { TaskRow } from "../taskList";

type TaskLineProps = {
  readonly row: TaskRow;
  readonly onWithdraw: (taskId: string) => void;
  readonly onStop: (taskId: string) => void;
  readonly onUndo: (taskId: string) => void;
};

/** What a question to look into says on its row. */
const justLooking = "Just looking, changing nothing";
const openingPullRequest = "Opens a pull request when it's done";

/** The one thing to do about a task where it stands, as a glyph at the end of its line. */
const TaskButton = ({
  label,
  hint,
  onClick,
  children,
}: {
  readonly label: string;
  readonly hint: string;
  readonly onClick: () => void;
  readonly children: ReactNode;
}) => (
  <Tooltip>
    <TooltipTrigger
      render={
        <Button
          aria-label={label}
          className="task-row__withdraw"
          onClick={onClick}
          size="icon-xs"
          variant="ghost"
        />
      }
    >
      {children}
    </TooltipTrigger>
    <TooltipContent>{hint}</TooltipContent>
  </Tooltip>
);

/**
 * One of a critter's tasks: how it stands, whatever else is worth knowing of
 * it, and what can be done about it. One its critter has shared out lists its
 * parts under it, so whoever asked can see who has what without going round
 * the household.
 */
export const TaskLine = ({ row, onWithdraw, onStop, onUndo }: TaskLineProps) => {
  const { id, title, partOf, parts } = row;
  const notes = [
    row.from,
    row.scout ? justLooking : null,
    row.pullRequest ? openingPullRequest : null,
    row.agent,
    row.after,
    row.undo,
    row.merge,
  ].filter((note) => note !== null);

  return (
    <li className="task-row" data-state={row.state}>
      <span aria-hidden="true" className="task-row__dot" />
      <span
        className="task-row__title"
        title={[...notes, ...(partOf === null ? [] : [`Part of “${partOf}”`]), title].join("\n")}
      >
        {notes.map((note) => (
          <span className="task-row__from" key={note}>
            {note}
          </span>
        ))}
        {title}
      </span>
      <span className="task-row__state">{row.label}</span>
      {row.canWithdraw && (
        <TaskButton hint="Take back" label={`Take back "${title}"`} onClick={() => onWithdraw(id)}>
          <CloseIcon />
        </TaskButton>
      )}
      {row.canStop && (
        <TaskButton hint="Stop" label={`Stop "${title}"`} onClick={() => onStop(id)}>
          <StopIcon />
        </TaskButton>
      )}
      {row.canUndo && (
        <TaskButton hint="Undo its changes" label={`Undo "${title}"`} onClick={() => onUndo(id)}>
          <UndoIcon />
        </TaskButton>
      )}
      {parts.length > 0 && (
        <ul aria-label={`Parts of "${title}"`} className="task-row__parts">
          {parts.map((part) => (
            <li className="task-part" data-state={part.state} key={part.id}>
              <span aria-hidden="true" className="task-row__dot" />
              <span className="task-row__title" title={`${part.who}: ${part.title}`}>
                <span className="task-part__who">{part.who}</span>
                {part.title}
              </span>
              <span className="task-row__state">{part.label}</span>
            </li>
          ))}
          {row.unlistedParts > 0 && (
            <li className="tasks-panel__more">{`And ${row.unlistedParts} more`}</li>
          )}
        </ul>
      )}
    </li>
  );
};
