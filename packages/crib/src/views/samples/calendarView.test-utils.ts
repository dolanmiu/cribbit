import type { ViewDraft } from "../viewSpec";
import { dayFrom, momentFrom, sinceMonday } from "./sampleDates.test-utils";

type Row = readonly [
  day: number,
  from: string,
  to: string,
  title: string,
  group: string,
  place?: string,
];

const week: readonly Row[] = [
  [0, "09:00", "09:30", "Plan the week", "Home"],
  [0, "13:00", "14:00", "Lunch with Nina", "Personal", "The Anchor"],
  [1, "08:30", "09:15", "School run and drop-off", "Family"],
  [1, "10:00", "11:30", "Accountant: year end", "Work", "Video call"],
  [1, "10:30", "11:15", "Boiler service", "Home", "At home"],
  [2, "12:00", "13:00", "Dentist", "Personal", "14 High Street"],
  [2, "15:00", "16:30", "Supplier review", "Work", "Video call"],
  [3, "09:30", "10:30", "Stock count", "Work"],
  [3, "17:30", "19:00", "Swimming lessons", "Family", "Leisure centre"],
  [4, "09:52", "10:40", "Train to Waterloo", "Personal", "Platform 2"],
  [4, "11:00", "12:30", "Pitch: autumn range", "Work", "Town hall"],
  [4, "14:00", "15:00", "Catch up with Marcus", "Work"],
  [5, "10:00", "12:00", "Football", "Family", "Rec ground"],
  [6, "12:30", "15:00", "Sunday lunch", "Family", "Mum's"],
  [8, "10:00", "11:00", "Car service", "Home"],
  [10, "18:00", "20:00", "Parents' evening", "Family"],
  [-4, "11:00", "12:00", "Quarterly review", "Work"],
  [-6, "16:00", "17:00", "Haircut", "Personal"],
  [15, "09:00", "10:00", "Insurance renewal call", "Home"],
];

/** A calendar service's answer: events nested the way calendars send them. */
export const calendarAnswers = (now: Date) => {
  const monday = -sinceMonday(now);

  return {
    calendar: {
      kind: "calendar#events",
      items: [
        ...week.map(([day, from, to, summary, organizer, location], index) => ({
          id: `event-${index}`,
          summary,
          location,
          organizer: { displayName: organizer },
          start: { dateTime: momentFrom(now, monday + day, from) },
          end: { dateTime: momentFrom(now, monday + day, to) },
        })),
        {
          id: "event-bins",
          summary: "Recycling out",
          organizer: { displayName: "Home" },
          start: { date: dayFrom(now, monday + 2) },
          end: { date: dayFrom(now, monday + 3) },
        },
      ],
    },
  };
};

export const calendarSpec: ViewDraft = {
  title: "Family calendar",
  everyMinutes: 15,
  sources: {
    calendar: {
      plugin: "Google Calendar",
      tool: "list_events",
      arguments: { timeMin: "{{today-31}}", timeMax: "{{today+31}}", singleEvents: true },
    },
  },
  blocks: [
    {
      kind: "calendar",
      opens: "week",
      width: "full",
      data: `{
  "events": calendar.items.{
    "title": summary,
    "starts": start.dateTime ? start.dateTime : start.date,
    "ends": end.dateTime ? end.dateTime : end.date,
    "allDay": $exists(start.date),
    "place": location,
    "group": organizer.displayName
  }
}`,
    },
  ],
};
