import { limits } from "./limits";
import type { DocumentSchema, Timestamp } from "./schema";

/**
 * Where a keepsake is kept: on the web (a Notion page, a pull request, a
 * database's console), or as a file on the computer its agent ran on.
 */
export const keepsakePlaces = ["web", "file"] as const;

export type KeepsakePlace = (typeof keepsakePlaces)[number];

/**
 * Something lasting a critter's agent made while doing a task, under
 * `cribs/{cribId}/keepsakes/{keepsakeId}`: a saved file, a page, a record.
 * Finished work plants a flower in the meadow's garden, and a keepsake is
 * what that flower links back to in the world outside the crib.
 *
 * Keepsakes are written once and never changed, by the agent through its
 * runner's account, so they live in a collection of their own rather than on
 * the task, which its runner and its players keep moving along.
 */
export type KeepsakeDocument = {
  /** The task it came out of. */
  readonly taskId: string;
  /** The critter whose agent left it. */
  readonly critterId: string;
  /** What it is, in a line, such as "Q3 roadmap in Notion". */
  readonly title: string;
  readonly place: KeepsakePlace;
  /** Its address on the web (`http` or `https` only), or the file's full path. */
  readonly where: string;
  readonly leftBy: string;
  readonly leftAt: Timestamp;
};

export const keepsakeSchema: DocumentSchema<KeepsakeDocument> = {
  taskId: { kind: "string", maxLength: limits.id },
  critterId: { kind: "string", maxLength: limits.id },
  title: { kind: "string", maxLength: limits.title },
  place: { kind: "oneOf", values: keepsakePlaces },
  where: { kind: "string", maxLength: limits.url },
  leftBy: { kind: "string", maxLength: limits.id },
  leftAt: { kind: "timestamp" },
};
