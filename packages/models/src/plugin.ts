import type { ShopKind } from "./furniture";
import { limits } from "./limits";
import type { DocumentSchema, Timestamp } from "./schema";

/**
 * The pieces a plugin's tools can be used at. A critter walks to one before
 * its agent's tool runs, so a plugin belongs somewhere: a calendar's tools at
 * the calendar, an inbox's at the letterbox. The catalogue says what each is
 * for (`tools` in `@punktown/crib`'s `furnitureSpecs`).
 */
export const pluginPieces = [
  "calendar",
  "letterbox",
  "filing-cabinet",
  "kanban-board",
  "whiteboard",
  "bookshelf",
  "workbench",
] as const satisfies readonly ShopKind[];

export type PluginPiece = (typeof pluginPieces)[number];

/**
 * A remote MCP server someone in the crib added, under
 * `cribs/{cribId}/plugins/{pluginId}`, whose tools every critter's agent is
 * given for its tasks. It lives in the crib rather than in one browser, so
 * every terminal running a critter can read it.
 *
 * Only its address is kept: signing in to it stays on each computer that
 * runs its tools, so no secret is ever stored here. A plugin is added
 * and taken away, never changed.
 */
export type PluginDocument = {
  /** What players call it, such as "Linear". */
  readonly name: string;
  /** Its MCP endpoint: `https`, or plain `http` only on the computer it runs on. */
  readonly url: string;
  /** Where its tools are used, as whoever added it chose. */
  readonly piece: PluginPiece;
  readonly addedBy: string;
  readonly addedAt: Timestamp;
};

export const pluginSchema: DocumentSchema<PluginDocument> = {
  name: { kind: "string", maxLength: limits.name },
  url: { kind: "string", maxLength: limits.url },
  piece: { kind: "oneOf", values: pluginPieces },
  addedBy: { kind: "string", maxLength: limits.id },
  addedAt: { kind: "timestamp" },
};
