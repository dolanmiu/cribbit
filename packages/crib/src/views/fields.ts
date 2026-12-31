import { z } from "zod";

/**
 * The longest any one piece of text in a view may be. A view is a glance at a
 * service, not a copy of it, and every view shares one stored document.
 */
const longestText = 2000;

/** Text as services send it: a number or a yes stands in for its own words. */
export const text = z.preprocess(
  (value) => (typeof value === "number" || typeof value === "boolean" ? String(value) : value),
  z.string().max(longestText),
);

/** Text a service often leaves out, or sends as `null` or an empty string. */
export const maybeText = z.preprocess(
  (value) => (value === null || value === "" ? undefined : value),
  text.optional(),
);

/** A number, which plenty of services send as text ("34.50"). */
export const number = z.preprocess(
  (value) => (typeof value === "string" && value.trim() !== "" ? Number(value) : value),
  z.number(),
);

export const maybeNumber = z.preprocess(
  (value) => (value === null || value === "" ? undefined : value),
  number.optional(),
);

/**
 * A day (`2026-12-24`) or a moment (`2026-12-24T09:30:00Z`). Checked here, so
 * a service that changes how it writes dates breaks the view out loud rather
 * than drawing everything at the wrong time.
 */
export const when = z
  .string()
  .refine((value) => /^\d{4}-\d{2}-\d{2}/.test(value) && !Number.isNaN(Date.parse(value)), {
    message: "Expected a date such as 2026-12-24 or 2026-12-24T09:30:00Z",
  })
  .describe("date");

export const maybeWhen = z.preprocess(
  (value) => (value === null || value === "" ? undefined : value),
  when.optional(),
);

/**
 * A list of `item`, forgiving the two shapes a recipe gives by accident: one
 * thing on its own, which JSONata leaves unwrapped, and nothing at all.
 */
export const listOf = <Item extends z.ZodType>(item: Item, atMost: number) =>
  z.preprocess(
    (value) =>
      value === undefined || value === null ? [] : Array.isArray(value) ? value : [value],
    z.array(item).max(atMost),
  );

/** The colours a tag may take, by what they're called rather than what they mean. */
export const tones = ["neutral", "blue", "red", "green", "amber", "violet"] as const;

/** A tone, or plain when a service has a colour of its own that PunkTown hasn't. */
export const tone = z.enum(tones).catch("neutral");

export type Tone = (typeof tones)[number];
