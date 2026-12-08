/** What a calendar's page shows: the month and day at its top, and what's on below. */
export type CalendarPage = {
  readonly month: string;
  readonly day: number;
  /** What's on today, as an agent wired it up, or `null` while nothing is. */
  readonly today: string | null;
};

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * The page for `now`, on the player's own calendar: everyone sees their own
 * today, as a calendar on their desk would show it.
 */
export const calendarPage = (now: Date, today: string | null): CalendarPage => {
  const shown = today?.trim() ?? "";

  return {
    month: months[now.getMonth()],
    day: now.getDate(),
    today: shown.length > 0 ? shown : null,
  };
};

/**
 * `text` broken into lines no wider than `width` by `measure`, at most
 * `most` of them, the last cut short with an ellipsis if it all won't fit.
 * A word too long for a line is cut to fit it.
 */
export const wrapLines = (
  text: string,
  width: number,
  most: number,
  measure: (line: string) => number,
): string[] => {
  const fit = (line: string): string => {
    let cut = line;

    while (cut.length > 1 && measure(`${cut}…`) > width) {
      cut = cut.slice(0, -1);
    }

    return cut === line ? line : `${cut.trimEnd()}…`;
  };
  const lines = text
    .split(/\s+/)
    .filter((word) => word.length > 0)
    .reduce<string[]>((built, word) => {
      const last = built.at(-1);
      const joined = last === undefined ? word : `${last} ${word}`;

      return last !== undefined && measure(joined) <= width
        ? [...built.slice(0, -1), joined]
        : [...built, word];
    }, []);

  if (lines.length <= most) {
    return lines.map((line) => (measure(line) <= width ? line : fit(line)));
  }

  const kept = lines.slice(0, most);

  return [
    ...kept.slice(0, -1).map((line) => (measure(line) <= width ? line : fit(line))),
    fit(`${kept.at(-1)}…`),
  ];
};
