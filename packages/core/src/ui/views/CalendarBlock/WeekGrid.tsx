import type { CSSProperties } from "react";

import { clockTime, dayOf } from "../words";
import { eventsOn, laneEvents, type PlacedEvent } from "./calendarDays";

const hoursOf = (at: Date): number => at.getHours() + at.getMinutes() / 60;

/** The hours worth drawing: the working day, stretched to whatever falls outside it. */
const hoursShown = (events: readonly PlacedEvent[]): readonly number[] => {
  const timed = events.filter(({ allDay }) => !allDay);
  const first = Math.floor(Math.min(8, ...timed.map(({ from }) => hoursOf(from))));
  const last = Math.ceil(Math.max(18, ...timed.map((event) => hoursOf(event.from) + lasts(event))));

  return Array.from({ length: Math.min(24, last) - first }, (_, index) => first + index);
};

/** How many whole lines of words fit an event this many hours long. */
const linesIn = (hours: number): number => Math.max(1, Math.floor((hours * 41.6 - 6) / 15.6));

const lasts = ({ from, to }: PlacedEvent): number => (to.getTime() - from.getTime()) / 3_600_000;

/** A week to scale, so a gap in the day looks like one. */
export const WeekGrid = ({
  days,
  events,
  now,
}: {
  days: readonly Date[];
  events: readonly PlacedEvent[];
  now: Date;
}) => {
  const shown = days.map((day) => ({ day, events: eventsOn(events, day) }));
  const hours = hoursShown(shown.flatMap((one) => one.events));
  const at = (time: Date): number => hoursOf(time) - hours[0];
  // Before breakfast or late at night, now is off the hours drawn, and so has no place on them.
  const isNowShown = at(now) >= 0 && at(now) <= hours.length;

  return (
    <div className="view-week" style={{ "--hours": hours.length } as CSSProperties}>
      <div className="view-week__heads">
        <span />
        {shown.map(({ day, events: held }) => (
          <div data-today={dayOf(day) === dayOf(now) || undefined} key={dayOf(day)}>
            <p>
              {day.toLocaleDateString(undefined, { weekday: "short" })} <b>{day.getDate()}</b>
            </p>
            {held
              .filter(({ allDay }) => allDay)
              .map((event) => (
                <span className="view-event-chip" data-hue={event.hue} key={event.title}>
                  {event.title}
                </span>
              ))}
          </div>
        ))}
      </div>
      <div className="view-week__days">
        <ol aria-hidden className="view-week__hours">
          {hours.map((hour) => (
            <li key={hour}>{String(hour).padStart(2, "0")}:00</li>
          ))}
        </ol>
        {shown.map(({ day, events: held }) => (
          <ul aria-label={day.toLocaleDateString(undefined, { weekday: "long" })} key={dayOf(day)}>
            {isNowShown && dayOf(day) === dayOf(now) && (
              <li
                aria-label={`Now, ${clockTime(now)}`}
                className="view-week__now"
                style={{ "--at": at(now) } as CSSProperties}
              />
            )}
            {laneEvents(held.filter(({ allDay }) => !allDay)).map(({ event, lane, lanes }) => (
              <li
                className="view-event"
                data-hue={event.hue}
                data-past={event.to < now || undefined}
                key={`${event.starts} ${event.title}`}
                style={
                  {
                    "--at": at(event.from),
                    "--long": lasts(event),
                    "--lines": linesIn(lasts(event)),
                    "--lane": lane,
                    "--lanes": lanes,
                  } as CSSProperties
                }
                title={`${event.title}, ${clockTime(event.from)} to ${clockTime(event.to)}${event.place ? `, ${event.place}` : ""}`}
              >
                <p>
                  <b>{event.title}</b> {clockTime(event.from)}
                  {event.place && `, ${event.place}`}
                </p>
              </li>
            ))}
          </ul>
        ))}
      </div>
    </div>
  );
};
