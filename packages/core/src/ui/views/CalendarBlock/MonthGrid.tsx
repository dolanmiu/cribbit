import { clockTime, dayOf } from "../words";
import { eventsOn, monthOf, type PlacedEvent, weekOf } from "./calendarDays";

/** How many events a day names before it only counts the rest. */
const named = 3;

/** A month at a glance; picking a day opens its week. */
export const MonthGrid = ({
  month,
  events,
  now,
  onPick,
}: {
  month: Date;
  events: readonly PlacedEvent[];
  now: Date;
  onPick: (day: Date) => void;
}) => {
  return (
    <div className="view-month">
      {weekOf(month).map((day) => (
        <p className="view-month__name" key={day.getDay()}>
          {day.toLocaleDateString(undefined, { weekday: "short" })}
        </p>
      ))}
      {monthOf(month).map((day) => {
        const held = eventsOn(events, day);

        return (
          <button
            aria-label={`${day.toLocaleDateString(undefined, { day: "numeric", month: "long" })}, ${held.length} ${held.length === 1 ? "event" : "events"}`}
            data-other={day.getMonth() !== month.getMonth() || undefined}
            data-today={dayOf(day) === dayOf(now) || undefined}
            key={dayOf(day)}
            onClick={() => onPick(day)}
            type="button"
          >
            <b>{day.getDate()}</b>
            {held.slice(0, named).map((event) => (
              <span
                className="view-event-chip"
                data-hue={event.hue}
                key={`${event.starts} ${event.title}`}
              >
                {!event.allDay && <time>{clockTime(event.from)}</time>}
                <i>{event.title}</i>
              </span>
            ))}
            {held.length > named && <small>{held.length - named} more</small>}
          </button>
        );
      })}
    </div>
  );
};
