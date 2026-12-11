import { type KnownAgent, knownAgents } from "@cribbit/crib/agents";

/** Where this computer keeps the checkouts someone runs in a crib. */
const checkoutsKey = (uid: string, cribId: string): string => `cribbit:checkouts:${uid}:${cribId}`;

/** Where this computer keeps the agent its checkouts' tasks run with. */
const agentKey = "cribbit:agent";

/**
 * The checkouts this person runs critters for in `cribId` on this computer,
 * by their top folders. A critter's home is a hash that can't be turned back
 * into a folder, so the folders themselves are kept here, and only here.
 * Storage can be turned off or full, so a failure only means none are run.
 */
export const rememberedCheckouts = (uid: string, cribId: string): string[] => {
  try {
    const stored: unknown = JSON.parse(
      window.localStorage.getItem(checkoutsKey(uid, cribId)) ?? "[]",
    );

    return Array.isArray(stored)
      ? stored.filter((path): path is string => typeof path === "string")
      : [];
  } catch {
    return [];
  }
};

/** Remembers the checkouts they run in `cribId`, for the next time the crib opens here. */
export const rememberCheckouts = (uid: string, cribId: string, paths: readonly string[]): void => {
  try {
    if (paths.length === 0) {
      window.localStorage.removeItem(checkoutsKey(uid, cribId));
    } else {
      window.localStorage.setItem(checkoutsKey(uid, cribId), JSON.stringify(paths));
    }
  } catch {
    // Nothing is lost but the list, which only means adding them again.
  }
};

/** The agent this computer's checkouts run their tasks with: the one chosen last, or Claude. */
export const rememberedAgent = (): KnownAgent => {
  let id: string | null = null;

  try {
    id = window.localStorage.getItem(agentKey);
  } catch {
    // Storage is off, so the first agent it is.
  }

  return knownAgents.find((agent) => agent.id === id) ?? knownAgents[0];
};

export const rememberAgent = (id: string): void => {
  try {
    window.localStorage.setItem(agentKey, id);
  } catch {
    // Only the choice is lost, which falls back to the first agent.
  }
};
