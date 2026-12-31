import type { StoredFreeWill } from "@punktown/crib";

import type { Speech } from "../chats/speech";

/** How long a critter's thought stays up as it sets off: long enough to read. */
export const thoughtMs = 12_000;

/**
 * What critters are thinking at `nowMs`, over their heads: each that has just
 * chosen what to do with its own time, why. So a player sees it make up its
 * mind, rather than only wander off.
 */
export const thoughtsAt = (freeWills: readonly StoredFreeWill[], nowMs: number): Speech[] =>
  freeWills.flatMap(({ critterId, lately: [latest] }) =>
    latest !== undefined && latest.thought !== "" && Math.abs(nowMs - latest.atMs) < thoughtMs
      ? [{ critterId, words: latest.thought, isThought: true }]
      : [],
  );
