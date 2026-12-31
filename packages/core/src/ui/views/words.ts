import type { Format } from "@punktown/crib/views";

/** The day a moment falls on where whoever is looking lives, as `2026-12-24`. */
export const dayOf = (at: Date): string => {
  const pad = (part: number): string => String(part).padStart(2, "0");

  return `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`;
};

/**
 * A stored day or moment as a date. A bare day is read as that day here, since
 * JavaScript would take it for midnight in London and draw it a day early
 * anywhere to the west.
 */
export const dateOf = (when: string): Date => {
  return new Date(when.length === 10 ? `${when}T00:00:00` : when);
};

export const addDays = (at: Date, days: number): Date => {
  return new Date(at.getFullYear(), at.getMonth(), at.getDate() + days);
};

/*
 * Each way of writing a date, made once: making one costs far more than using
 * it, and a long chat or table writes hundreds every time it's drawn.
 */
const clock = new Intl.DateTimeFormat(undefined, {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});
const dayAndMonth = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" });
const fullDate = new Intl.DateTimeFormat(undefined, {
  day: "numeric",
  month: "short",
  year: "numeric",
});
const namedDay = new Intl.DateTimeFormat(undefined, {
  weekday: "long",
  day: "numeric",
  month: "long",
});

export const clockTime = (at: Date): string => clock.format(at);

export const shortDate = (at: Date): string => dayAndMonth.format(at);

/** A place along the bottom in words: a date said shortly, or whatever it's called. */
export const placeName = (place: string): string => {
  return /^\d{4}-\d{2}-\d{2}/.test(place) ? shortDate(dateOf(place)) : place;
};

/** A day as people say it: today, tomorrow, or its name and date. */
export const dayName = (at: Date, now: Date): string => {
  const nearby = new Map([
    [dayOf(now), "Today"],
    [dayOf(addDays(now, 1)), "Tomorrow"],
    [dayOf(addDays(now, -1)), "Yesterday"],
  ]);

  return nearby.get(dayOf(at)) ?? namedDay.format(at);
};

const amount = (value: number, options: Intl.NumberFormatOptions): string => {
  return new Intl.NumberFormat(undefined, options).format(value);
};

/** An amount of money, without the pence when there are none. */
const money = (value: number, currency: string): string => {
  const isWhole = Number.isInteger(value) || Math.abs(value) >= 1000;

  return amount(value, {
    style: "currency",
    currency,
    minimumFractionDigits: isWhole ? 0 : 2,
    maximumFractionDigits: isWhole ? 0 : 2,
  });
};

/** Whether a format is an amount, which lines up on the right in a column. */
export const isAmount = (format: Format): boolean => {
  return format === "number" || format === "money" || format === "percent";
};

/** A value written out the way its column or figure asks. */
export const written = (
  value: string | number | boolean | null | undefined,
  format: Format,
  currency = "GBP",
): string => {
  if (value === null || value === undefined || value === "") {
    return "–";
  }

  if (typeof value === "boolean") {
    return value ? "Yes" : "No";
  }

  if (typeof value === "number") {
    return format === "money"
      ? money(value, currency)
      : format === "percent"
        ? `${amount(value, { maximumFractionDigits: 1 })}%`
        : amount(value, { maximumFractionDigits: 2 });
  }

  if (format === "date" || format === "time") {
    const at = dateOf(value);

    return format === "date" ? fullDate.format(at) : clockTime(at);
  }

  return value;
};
