import { calendarPage } from "../../../furniture/calendarPage";
import type { HookFaceProps } from "../faceProps";
import { HookWiring } from "../HookWiring/HookWiring";

import "./calendarFace.css";

/**
 * A calendar's page, torn from a desk calendar on its rings: the month on a
 * terracotta band, today's date large, and what's on today written on the
 * ruled page below, as the calendar in the meadow shows it. Everyone sees
 * their own today, as a calendar on their desk would show it.
 */
export const CalendarFace = ({ row, askers, onAsk }: HookFaceProps) => {
  const now = new Date();
  const page = calendarPage(now, row.value);
  const month = now.toLocaleDateString("en-GB", { month: "long" });
  const weekday = now.toLocaleDateString("en-GB", { weekday: "long" });

  return (
    <>
      <figure aria-label={`The page for ${weekday} ${page.day} ${month}`} className="desk-calendar">
        <span aria-hidden="true" className="desk-calendar__rings">
          <span />
          <span />
          <span />
        </span>
        <p className="desk-calendar__month">{month}</p>
        <p className="desk-calendar__date">
          <span className="desk-calendar__day">{page.day}</span>
          <span className="desk-calendar__weekday">{weekday}</span>
        </p>
        <figcaption className="desk-calendar__page">
          <span className="desk-calendar__heading">{row.label}</span>
          {page.today !== null ? (
            <span className="desk-calendar__today">{page.today}</span>
          ) : (
            <span className="desk-calendar__blank">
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
