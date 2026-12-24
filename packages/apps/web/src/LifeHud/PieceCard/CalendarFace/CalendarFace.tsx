import { calendarPage } from "../../../furniture/calendarPage";
import type { HookFaceProps } from "../faceProps";
import { HookWiring } from "../HookWiring/HookWiring";

import "./calendarFace.css";

/**
 * Today, as the calendar in the meadow shows it: the date, and what's on.
 * Everyone sees their own today, as a calendar on their desk would show it.
 */
export const CalendarFace = ({ row, askers, onAsk }: HookFaceProps) => {
  const now = new Date();
  const page = calendarPage(now, row.value);
  const month = now.toLocaleDateString("en-GB", { month: "long" });
  const weekday = now.toLocaleDateString("en-GB", { weekday: "long" });

  return (
    <>
      <figure aria-label={`The page for ${weekday} ${page.day} ${month}`} className="today-face">
        <p className="today-face__date">
          <span className="today-face__month">{month}</span>
          <span className="today-face__day">{page.day}</span>
          <span className="today-face__weekday">{weekday}</span>
        </p>
        <figcaption className="today-face__page">
          <span className="today-face__heading">{row.label}</span>
          {page.today !== null ? (
            <span className="today-face__today">{page.today}</span>
          ) : (
            <span className="today-face__blank">
              {row.value === null ? `Nothing wired up yet. ${row.hint}.` : "Nothing on today."}
            </span>
          )}
        </figcaption>
      </figure>
      <div className="piece-card__wiring">
        <HookWiring askers={askers} onAsk={onAsk} row={row} />
      </div>
    </>
  );
};
