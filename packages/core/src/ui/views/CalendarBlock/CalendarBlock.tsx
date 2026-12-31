import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";

import type { BlockData } from "@punktown/crib/views";

import { useWidth } from "../useWidth";
import { addDays, shortDate } from "../words";
import { Agenda } from "./Agenda";
import { groupsOf, placeEvents, weekOf } from "./calendarDays";
import { MonthGrid } from "./MonthGrid";
import { WeekGrid } from "./WeekGrid";

import "./calendarBlock.css";

const spans = ["week", "month", "agenda"] as const;

type Span = (typeof spans)[number];

const spanNames: Readonly<Record<Span, string>> = {
  week: "Week",
  month: "Month",
  agenda: "Agenda",
};

/** Narrower than this, seven columns of events can't be read. */
const roomForWeek = 560;

/** A week runs from its Monday; the agenda from the day itself, since it's for what's next. */
const daysShown = (day: Date, span: Span): readonly Date[] => {
  return span === "agenda"
    ? Array.from({ length: 7 }, (_, index) => addDays(day, index))
    : weekOf(day);
};

const headingOf = (day: Date, span: Span): string => {
  if (span === "month") {
    return day.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  }

  const days = daysShown(day, span);

  return `${shortDate(days[0])} – ${shortDate(days[6])}`;
};

/** A calendar service's events, by the week, the month or as a list of what's next. */
export const CalendarBlock = ({
  data,
  now,
  opens,
}: {
  data: BlockData<"calendar">;
  now: Date;
  opens?: Span;
}) => {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [chosen, setChosen] = useState<Span>();
  const [day, setDay] = useState(now);
  const span = chosen ?? (width > 0 && width < roomForWeek ? "agenda" : (opens ?? "week"));
  const events = placeEvents(data.events);
  const turn = (by: number) =>
    setDay(
      span === "month" ? new Date(day.getFullYear(), day.getMonth() + by, 1) : addDays(day, by * 7),
    );

  return (
    <div className="view-calendar" ref={ref}>
      <div className="view-calendar__bar">
        <div className="view-calendar__turn">
          <button aria-label="Earlier" onClick={() => turn(-1)} type="button">
            <ChevronLeft aria-hidden size={16} />
          </button>
          <button onClick={() => setDay(now)} type="button">
            Today
          </button>
          <button aria-label="Later" onClick={() => turn(1)} type="button">
            <ChevronRight aria-hidden size={16} />
          </button>
        </div>
        <p aria-live="polite" className="view-calendar__when">
          {headingOf(day, span)}
        </p>
        <div aria-label="Show by" className="view-segments" role="group">
          {spans.map((one) => (
            <button
              aria-pressed={one === span}
              key={one}
              onClick={() => setChosen(one)}
              type="button"
            >
              {spanNames[one]}
            </button>
          ))}
        </div>
      </div>

      {span === "week" && <WeekGrid days={weekOf(day)} events={events} now={now} />}
      {span === "month" && (
        <MonthGrid
          events={events}
          month={day}
          now={now}
          onPick={(picked) => {
            setDay(picked);
            setChosen(width < roomForWeek ? "agenda" : "week");
          }}
        />
      )}
      {span === "agenda" && <Agenda days={daysShown(day, span)} events={events} now={now} />}

      <ul aria-label="Calendars" className="view-key">
        {groupsOf(data.events).map((group, index) => (
          <li key={group}>
            <span className="view-key__swatch" data-hue={(index % 5) + 1} />
            {group}
          </li>
        ))}
      </ul>
    </div>
  );
};
