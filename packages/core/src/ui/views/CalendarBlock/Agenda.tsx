import { clockTime, dayName, dayOf } from "../words";
import { eventsOn, type PlacedEvent } from "./calendarDays";

/** A week as a list, which reads on the narrowest screen. */
export const Agenda = ({
  days,
  events,
  now,
}: {
  days: readonly Date[];
  events: readonly PlacedEvent[];
  now: Date;
}) => {
  const busy = days
    .map((day) => ({ day, events: eventsOn(events, day) }))
    .filter((one) => one.events.length > 0);

  if (busy.length === 0) {
    return <p className="view-nothing">Nothing in the calendar for these seven days.</p>;
  }

  return (
    <ol className="view-agenda">
      {busy.map(({ day, events: held }) => (
        <li data-today={dayOf(day) === dayOf(now) || undefined} key={dayOf(day)}>
          <h4>{dayName(day, now)}</h4>
          <ul>
            {held.map((event) => (
              <li data-past={event.to < now || undefined} key={`${event.starts} ${event.title}`}>
                <time>
                  {event.allDay ? "All day" : `${clockTime(event.from)} – ${clockTime(event.to)}`}
                </time>
                <span className="view-key__swatch" data-hue={event.hue} />
                <span>
                  {event.title}
                  {event.place && <small>{event.place}</small>}
                </span>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
};
