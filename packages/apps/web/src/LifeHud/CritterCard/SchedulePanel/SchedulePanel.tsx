import { useState } from "react";

import { Button } from "@punktown/core/ui/components/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@punktown/core/ui/components/tooltip";
import {
  isLive,
  nextStart,
  ownTimeZone,
  type ScheduleEdit,
  scheduleOf,
  shiftWords,
  startWords,
  type StoredSchedule,
} from "@punktown/crib";

import { useSignedIn } from "../../../account/AccountContext";
import type { InhabitedCrib } from "../../../crib/cribSnapshot";
import type { Critter } from "../../../critters/critter";
import { CloseIcon } from "../../HudIcon";
import { whyNotDirect } from "../whyNotDirect";
import { ScheduleForm } from "./ScheduleForm/ScheduleForm";

import "./schedulePanel.css";

type SchedulePanelProps = {
  readonly critter: Critter;
  readonly crib: InhabitedCrib;
  /** Changes the critter's schedule; it rejects when the crib turned the write down. */
  readonly onEdit: (edit: ScheduleEdit) => Promise<void>;
};

/** What the critter's hours come to: when it next works, and what might hold that up. */
const summaryOf = (
  name: string,
  schedule: StoredSchedule | null,
  isRunning: boolean,
  nowMs: number,
): string => {
  const { timeZone = "", shifts = [] } = schedule ?? {};
  const starts = shifts
    .map((shift) => nextStart(shift, timeZone, nowMs))
    .filter((atMs) => atMs !== null);

  return starts.length === 0
    ? `No schedule yet, so ${name} only works when it's given a task.`
    : [
        `Next at work ${startWords(Math.min(...starts), timeZone, nowMs)}.`,
        ...(timeZone === ownTimeZone()
          ? []
          : [`Times are in ${timeZone.split("/").at(-1)?.replaceAll("_", " ")}.`]),
        ...(isRunning
          ? []
          : [`${name} isn't running, so anything it misses starts once it's back.`]),
      ].join(" ");
};

/**
 * When a critter works and what at, and a line to say so in plain words. Its
 * own agent turns the words into the times listed here, so whoever wrote them
 * can see it understood, and take away any shift it got wrong. Everyone in
 * the crib can read it, and the person whose computer runs the critter sets it.
 */
export const SchedulePanel = ({ critter, crib, onEdit }: SchedulePanelProps) => {
  const { account } = useSignedIn();
  const [failed, setFailed] = useState(false);
  const { id, name } = critter;
  const stored = crib.critters.find((each) => each.id === id);

  if ((stored?.home ?? null) === null) {
    return (
      <div className="schedule-panel">
        <p className="critter-card__lede">
          A sample critter, so it has no agent to keep a schedule
        </p>
      </div>
    );
  }

  const nowMs = Date.now();
  const schedule = scheduleOf(crib, crib.schedules, id, nowMs);
  const { shifts = [], ask = null } = schedule ?? {};
  const isRunning = crib.runners.some((each) => each.id === stored?.runner && isLive(each, nowMs));
  const readOnly = whyNotDirect(critter, crib, schedule, account.uid, "set its schedule");

  const edit = (change: ScheduleEdit) => {
    setFailed(false);
    onEdit(change).catch(() => setFailed(true));
  };

  const takeAway = (label: string, hint: string, change: ScheduleEdit) =>
    readOnly === null && (
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              aria-label={label}
              className="shift-row__remove"
              onClick={() => edit(change)}
              size="icon-xs"
              variant="ghost"
            />
          }
        >
          <CloseIcon />
        </TooltipTrigger>
        <TooltipContent>{hint}</TooltipContent>
      </Tooltip>
    );

  return (
    <div className="schedule-panel">
      <p className="critter-card__lede">{summaryOf(name, schedule, isRunning, nowMs)}</p>

      {shifts.length > 0 && (
        <ul aria-label={`${name}'s shifts`} className="schedule-panel__list">
          {shifts.map((shift) => (
            <li className="shift-row" key={shift.id}>
              <span className="shift-row__when">{shiftWords(shift)}</span>
              <span className="shift-row__task">{shift.task}</span>
              {takeAway(`Remove "${shift.task}"`, "Remove", {
                kind: "removeShift",
                shiftId: shift.id,
              })}
            </li>
          ))}
        </ul>
      )}

      <div aria-live="polite">
        {ask !== null && (
          <div className="shift-row shift-row--ask" data-failed={ask.problem !== null}>
            <span className="shift-row__when">
              {ask.problem ??
                (isRunning
                  ? `${name} is working out the times…`
                  : `${name} will work this out once it's running.`)}
            </span>
            <span className="shift-row__task">{`“${ask.text}”`}</span>
            {ask.problem === null
              ? takeAway("Take back what you asked", "Take back", { kind: "dropAsk" })
              : takeAway("Put this away", "Put away", { kind: "dropAsk" })}
          </div>
        )}
      </div>

      {failed && (
        <p className="schedule-panel__problem" role="alert">
          That didn't save. Try again.
        </p>
      )}

      {readOnly === null ? (
        <ScheduleForm
          critterName={name}
          isEmpty={shifts.length === 0}
          onAsk={(text) =>
            onEdit({ kind: "ask", id: crypto.randomUUID(), text, timeZone: ownTimeZone() })
          }
        />
      ) : (
        <p className="schedule-panel__note">{readOnly}</p>
      )}
    </div>
  );
};
