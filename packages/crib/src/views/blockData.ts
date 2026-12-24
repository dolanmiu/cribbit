import { z } from "zod";

import { listOf, maybeNumber, maybeText, maybeWhen, number, text, tone, when } from "./fields";

/** How a figure or a table's column is written out. */
export const formats = ["text", "number", "money", "percent", "date", "time", "tag"] as const;

export type Format = (typeof formats)[number];

const calendar = z.object({
  events: listOf(
    z.object({
      title: text,
      starts: when,
      ends: maybeWhen,
      allDay: z.boolean().catch(false),
      place: maybeText,
      /** Which calendar it's from, which picks its colour. */
      group: maybeText,
    }),
    500,
  ),
});

const board = z.object({
  columns: listOf(
    z.object({
      title: text,
      cards: listOf(
        z.object({
          title: text,
          detail: maybeText,
          due: maybeWhen,
          labels: listOf(z.object({ text, tone }), 6),
          people: listOf(text, 8),
        }),
        100,
      ),
    }),
    12,
  ),
});

const cell = z.union([z.string().max(2000), z.number(), z.boolean(), z.null()]);

const table = z.object({
  columns: listOf(
    z.object({
      key: text,
      title: text,
      format: z.enum(formats).catch("text"),
      /** For tags: the colour each word takes. A word left out is plain. */
      tones: z.record(z.string(), tone).optional(),
    }),
    24,
  ),
  rows: listOf(z.record(z.string(), cell), 1000),
});

const chat = z.object({
  messages: listOf(
    z.object({ id: text, from: text, text, at: when, mine: z.boolean().catch(false) }),
    200,
  ),
  /** What to ask the service for to get the page before this one, if there is one. */
  older: maybeText,
});

const departures = z.object({
  from: text,
  services: listOf(
    z.object({
      due: when,
      expected: maybeWhen,
      destination: text,
      platform: maybeText,
      operator: maybeText,
      cancelled: z.boolean().catch(false),
      note: maybeText,
    }),
    60,
  ),
});

/** What the sky can do, which picks the weather's icon. */
export const skies = [
  "clear",
  "partly cloudy",
  "cloudy",
  "fog",
  "drizzle",
  "rain",
  "snow",
  "storm",
] as const;

export type Sky = (typeof skies)[number];

const sky = z.enum(skies);

const weather = z.object({
  place: text,
  unit: z.enum(["C", "F"]).catch("C"),
  now: z.object({
    temperature: number,
    feelsLike: maybeNumber,
    sky,
    wind: maybeText,
    humidity: maybeNumber,
  }),
  hours: listOf(z.object({ at: when, temperature: number, sky, rain: maybeNumber }), 48),
  days: listOf(z.object({ date: when, high: number, low: number, sky, rain: maybeNumber }), 14),
});

const figures = z.object({
  figures: listOf(
    z.object({
      label: text,
      value: number,
      format: z.enum(formats).catch("number"),
      /** How far it moved, as a percentage, against `against`. */
      change: maybeNumber,
      against: maybeText,
      better: z.enum(["up", "down"]).catch("up"),
    }),
    8,
  ),
});

const chart = z.object({
  series: listOf(
    z.object({
      name: text,
      points: listOf(z.object({ x: text, y: number }), 400),
    }),
    5,
  ),
});

const list = z.object({
  items: listOf(
    z.object({ title: text, detail: maybeText, at: maybeWhen, tag: maybeText, tone }),
    200,
  ),
});

/**
 * What each component needs to be given. This one table checks every reading,
 * tells the agent building a view what it can use, and types the components
 * that draw it, so the three can't drift apart.
 */
export const blockData = {
  calendar,
  board,
  table,
  chat,
  departures,
  weather,
  figures,
  chart,
  list,
} as const;

export type BlockKind = keyof typeof blockData;

export const blockKinds = Object.keys(blockData) as BlockKind[];

/** What the component of one kind is given to draw. */
export type BlockData<Kind extends BlockKind> = z.output<(typeof blockData)[Kind]>;
