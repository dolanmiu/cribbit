import type { BlockData } from "@punktown/crib/views";

import { addDays, dateOf, dayOf } from "../words";

type Event = BlockData<"calendar">["events"][number];

/** An event ready to place: its times as dates, and its calendar's colour. */
export type PlacedEvent = Event & {
  readonly from: Date;
  readonly to: Date;
  /** Which of the five series colours its calendar takes, from 1. */
  readonly hue: number;
};

const hour = 3_600_000;

/** The calendars the events come from, in an order that never follows the data. */
export const groupsOf = (events: readonly Event[]): readonly string[] => {
  return [...new Set(events.flatMap(({ group }) => (group ? [group] : [])))].sort();
};

export const placeEvents = (events: readonly Event[]): readonly PlacedEvent[] => {
  const groups = groupsOf(events);

  return events
    .map((event) => {
      const from = dateOf(event.starts);
      const ends = event.ends ? dateOf(event.ends) : new Date(from.getTime() + hour);
      const hue = event.group ? (groups.indexOf(event.group) % 5) + 1 : 1;

      return { ...event, from, to: ends > from ? ends : new Date(from.getTime() + hour), hue };
    })
    .sort((one, other) => one.from.getTime() - other.from.getTime());
};

/** The events of one day, all-day ones first. */
export const eventsOn = (events: readonly PlacedEvent[], day: Date): readonly PlacedEvent[] => {
  const key = dayOf(day);
  const next = addDays(day, 1);

  return events
    .filter(({ from, to, allDay }) => (allDay ? from < next && to > day : dayOf(from) === key))
    .sort((one, other) => Number(other.allDay) - Number(one.allDay));
};

/** The seven days of the week `day` is in, from its Monday. */
export const weekOf = (day: Date): readonly Date[] => {
  const monday = addDays(day, -((day.getDay() + 6) % 7));

  return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
};

/** The whole weeks that hold the month `day` is in. */
export const monthOf = (day: Date): readonly Date[] => {
  const first = weekOf(new Date(day.getFullYear(), day.getMonth(), 1))[0];
  const last = new Date(day.getFullYear(), day.getMonth() + 1, 0);
  const weeks = Math.ceil(((last.getTime() - first.getTime()) / hour / 24 + 1) / 7);

  return Array.from({ length: weeks * 7 }, (_, index) => addDays(first, index));
};

/** An event beside those it overlaps: which lane it takes, of how many. */
export type EventInLane = {
  readonly event: PlacedEvent;
  readonly lane: number;
  readonly lanes: number;
};

/** Shares a day's width between events that overlap, so none hides another. */
export const laneEvents = (events: readonly PlacedEvent[]): readonly EventInLane[] => {
  const clusters = events.reduce<PlacedEvent[][]>((found, event) => {
    const last = found.at(-1);

    return last?.some(({ to }) => to > event.from)
      ? [...found.slice(0, -1), [...last, event]]
      : [...found, [event]];
  }, []);

  return clusters.flatMap((cluster) => {
    const ends: number[] = [];
    const inLanes = cluster.map((event) => {
      const free = ends.findIndex((end) => end <= event.from.getTime());
      const lane = free === -1 ? ends.length : free;

      ends[lane] = event.to.getTime();

      return { event, lane };
    });

    return inLanes.map(({ event, lane }) => ({ event, lane, lanes: ends.length }));
  });
};
