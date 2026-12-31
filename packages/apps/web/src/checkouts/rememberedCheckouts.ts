import { largestCrew } from "@punktown/crib";
import { type KnownAgent, knownAgents } from "@punktown/crib/agents";

/** Where this computer keeps the checkouts someone runs in a crib. */
const checkoutsKey = (uid: string, cribId: string): string => `punktown:checkouts:${uid}:${cribId}`;

/** Where this computer keeps the agent its checkouts' tasks run with. */
const agentKey = "punktown:agent";

/** Where this computer keeps what its checkouts' agents do beyond their tasks. */
const beyondTasksKey = "punktown:beyondTasks";

/**
 * What this computer's checkouts' agents do beyond their tasks, each an
 * agent's turn that costs tokens: chat on the bench on their social breaks,
 * and look the hooks they wired up again when they come due, as a terminal
 * does unless it's run with `--no-chats` or `--no-refresh`.
 */
export type BeyondTasks = { readonly chats: boolean; readonly refresh: boolean };

/** What this computer's checkouts' agents do beyond their tasks: both, unless turned off here. */
export const rememberedBeyondTasks = (): BeyondTasks => {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(beyondTasksKey) ?? "{}");
    const { chats, refresh } = (
      typeof stored === "object" && stored !== null ? stored : {}
    ) as Record<string, unknown>;

    return { chats: chats !== false, refresh: refresh !== false };
  } catch {
    return { chats: true, refresh: true };
  }
};

export const rememberBeyondTasks = (beyond: BeyondTasks): void => {
  try {
    window.localStorage.setItem(beyondTasksKey, JSON.stringify(beyond));
  } catch {
    // Only the choice is lost, which falls back to doing both.
  }
};

/** A checkout someone runs here: its top folder, and how many critters its crew has. */
export type RememberedCheckout = { readonly path: string; readonly crew: number };

/** One stored checkout, kept as only its folder before crews, so as a crew of one. */
const checkoutIn = (stored: unknown): RememberedCheckout | null => {
  if (typeof stored === "string") {
    return { path: stored, crew: 1 };
  }

  if (typeof stored !== "object" || stored === null) {
    return null;
  }

  const { path, crew } = stored as Record<string, unknown>;

  return typeof path === "string"
    ? {
        path,
        crew:
          typeof crew === "number" && Number.isInteger(crew) && crew >= 1 && crew <= largestCrew
            ? crew
            : 1,
      }
    : null;
};

/**
 * The checkouts this person runs critters for in `cribId` on this computer,
 * by their top folders, with each one's crew. A critter's home is a hash that
 * can't be turned back into a folder, so the folders themselves are kept
 * here, and only here. Storage can be turned off or full, so a failure only
 * means none are run.
 */
export const rememberedCheckouts = (uid: string, cribId: string): RememberedCheckout[] => {
  try {
    const stored: unknown = JSON.parse(
      window.localStorage.getItem(checkoutsKey(uid, cribId)) ?? "[]",
    );

    return Array.isArray(stored)
      ? stored.map(checkoutIn).filter((checkout) => checkout !== null)
      : [];
  } catch {
    return [];
  }
};

/** Remembers the checkouts they run in `cribId`, for the next time the crib opens here. */
export const rememberCheckouts = (
  uid: string,
  cribId: string,
  checkouts: readonly RememberedCheckout[],
): void => {
  try {
    if (checkouts.length === 0) {
      window.localStorage.removeItem(checkoutsKey(uid, cribId));
    } else {
      window.localStorage.setItem(checkoutsKey(uid, cribId), JSON.stringify(checkouts));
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
