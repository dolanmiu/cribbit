import { limits } from "./limits";
import type { DocumentSchema, Timestamp } from "./schema";

/**
 * A remote MCP server someone in the crib added, under
 * `cribs/{cribId}/plugins/{pluginId}`, whose tools every critter's agent is
 * given for its tasks. It lives in the crib rather than in one browser, so
 * every terminal running a critter can read it.
 *
 * Only its address is kept: a server that needs signing in asks the agent
 * that connects to it, so no secret is ever stored here. A plugin is added
 * and taken away, never changed.
 */
export type PluginDocument = {
  /** What players call it, such as "Linear". */
  readonly name: string;
  /** Its MCP endpoint: `https`, or plain `http` only on the computer it runs on. */
  readonly url: string;
  readonly addedBy: string;
  readonly addedAt: Timestamp;
};

export const pluginSchema: DocumentSchema<PluginDocument> = {
  name: { kind: "string", maxLength: limits.name },
  url: { kind: "string", maxLength: limits.url },
  addedBy: { kind: "string", maxLength: limits.id },
  addedAt: { kind: "timestamp" },
};
