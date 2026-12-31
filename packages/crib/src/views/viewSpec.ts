import { z } from "zod";

import { limits } from "@punktown/models";

import { blockKinds, formats } from "./blockData";

/** How much of a view's width a block takes, when there's width to share. */
export const blockWidths = ["full", "two-thirds", "half", "third"] as const;

/** The shapes a chart comes in; every one of them has a single scale. */
export const chartForms = ["line", "columns", "ranking"] as const;

const source = z.object({
  /** The plugin the tool belongs to, by the name the crib knows it by. */
  plugin: z.string().max(80).describe("The plugin, by the name its tools are listed under"),
  tool: z.string().max(120).describe("One of its tools that only reads"),
  /**
   * What the tool is called with. Text such as `{{today}}` or `{{today+7}}` is
   * worked out at each reading (`fillArguments`), so a view of this week is
   * still of this week next week.
   */
  arguments: z.record(z.string(), z.unknown()).default({}),
});

const block = z.object({
  kind: z.enum(blockKinds),
  title: z.string().max(80).optional(),
  width: z.enum(blockWidths).default("full"),
  /** A JSONata expression over the sources' answers, giving what this kind draws. */
  data: z.string().max(6000).describe("JSONata over the sources, by name, giving the kind's shape"),
  /** Only for a calendar: how it opens. */
  opens: z.enum(["week", "month", "agenda"]).optional(),
  /** Only for a chart. */
  form: z.enum(chartForms).optional(),
  /** Only for a chart: how its amounts are written. */
  format: z.enum(formats).optional(),
});

/**
 * What the piece itself shows in the meadow, worked out at each reading: one
 * of its hooks, such as today's events on the calendar's page. It keeps a hook
 * current without an agent's turn each time.
 */
const glance = z.object({
  hook: z.string().max(limits.name),
  data: z.string().max(2000).describe("JSONata over the sources, giving the hook's value"),
});

/**
 * A view as its agent built it: which tools to call, and which components to
 * draw their answers with. It is data rather than code, so it can be saved,
 * checked, compared and drawn again without an AI, and nothing an agent or a
 * service wrote ever runs in someone's browser.
 */
export const viewSpec = z.object({
  title: z.string().min(1).max(80),
  /** How often it's read again while a computer is open. */
  everyMinutes: z.number().int().min(1).max(1440),
  /** The currency its money is in, as a code such as `GBP`. */
  currency: z.string().length(3).optional(),
  glance: glance.optional(),
  sources: z.record(z.string().regex(/^[a-z][a-zA-Z0-9]*$/), source),
  blocks: z.array(block).min(1).max(12),
});

export type ViewSpec = z.output<typeof viewSpec>;

/** A view as it's written down, where what has a default may be left out. */
export type ViewDraft = z.input<typeof viewSpec>;

export type ViewBlock = ViewSpec["blocks"][number];

export type ViewSource = ViewSpec["sources"][string];
