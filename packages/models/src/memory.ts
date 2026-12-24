import { limits } from "./limits";
import type { DocumentSchema, Timestamp } from "./schema";
import { sheetSettings } from "./sheet";

/** How much a critter can remember, about a long page: its agent reads it whole with every task. */
export const memorySettings = {
  /** As long as a note, which is what critters kept their memories in before this. */
  textLength: sheetSettings.textLength,
} as const;

/**
 * What a critter remembers between tasks, under
 * `cribs/{cribId}/memories/{critterId}`. Each task starts a new agent that
 * knows nothing the earlier ones learned, so each reads this as it starts and
 * writes it again as it ends. A blank one remembers nothing, which is how a
 * memory is wiped.
 *
 * It's the critter's own rather than a piece of furniture's, so it needs
 * nothing bought to have one. What it says steers an agent on somebody's own
 * computer, as who it is does, so only they may change it, by hand or through
 * their critter's agent.
 */
export type MemoryDocument = {
  /** All it remembers, as its agent wrote it, usually in Markdown. */
  readonly text: string;
  readonly writtenBy: string;
  readonly writtenAt: Timestamp;
};

export const memorySchema: DocumentSchema<MemoryDocument> = {
  text: { kind: "string", maxLength: memorySettings.textLength },
  writtenBy: { kind: "string", maxLength: limits.id },
  writtenAt: { kind: "timestamp" },
};
