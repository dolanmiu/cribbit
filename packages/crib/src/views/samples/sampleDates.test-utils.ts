const pad = (part: number): string => String(part).padStart(2, "0");

/** The day `days` after `now`, as `2026-12-24`, where whoever is looking lives. */
export const dayFrom = (now: Date, days: number): string => {
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);

  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
};

/** A moment `days` after `now`, at a time of day such as `09:30`. */
export const momentFrom = (now: Date, days: number, time: string): string => {
  return `${dayFrom(now, days)}T${time}:00`;
};

/** A moment some minutes from `now`, to the minute. */
export const minutesFrom = (now: Date, minutes: number): string => {
  const at = new Date(now.getTime() + minutes * 60_000);

  return momentFrom(at, 0, `${pad(at.getHours())}:${pad(at.getMinutes())}`);
};

/** How many days back this week's Monday was. */
export const sinceMonday = (now: Date): number => (now.getDay() + 6) % 7;
