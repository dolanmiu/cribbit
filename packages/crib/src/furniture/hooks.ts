import { limits } from "@punktown/models";

/**
 * What kind of value a hook shows, which decides how its piece shows it:
 * a line of text, a count of things waiting, or a level out of 100.
 */
export type HookKind = "text" | "count" | "level";

/**
 * Something a piece can show from the world outside the crib, such as a
 * calendar's events for today. An agent wires it up with whatever tools it
 * has, so the hint names the kind of source that fits rather than one product.
 */
export type HookSpec = {
  /** How the hook is named in storage and to agents, such as `today`. */
  readonly key: string;
  /** What it shows, as the meadow puts it. */
  readonly label: string;
  readonly kind: HookKind;
  /** For an agent: what to show, and where it might come from. */
  readonly hint: string;
};

/** The most a level can be: a level is out of 100. */
export const fullLevel = 100;

/** The whole number `value` holds, or `null` if it holds anything else. */
const wholeNumberIn = (value: string): number | null => {
  return /^\d+$/.test(value.trim()) ? Number.parseInt(value.trim(), 10) : null;
};

/**
 * What's wrong with showing `value` on a hook of `kind`, in a sentence an
 * agent can act on, or `null` where it's fine. Agents write hooks, so this is
 * where a wrong value is turned back with a reason rather than stored.
 */
export const hookValueProblem = (kind: HookKind, value: string): string | null => {
  if (value.trim().length === 0) {
    return "Give it something to show.";
  }

  if (value.length > limits.hookValue) {
    return `Keep it to ${limits.hookValue} characters.`;
  }

  if (kind === "count" && wholeNumberIn(value) === null) {
    return "A count is a whole number, such as 3.";
  }

  if (kind === "level") {
    const level = wholeNumberIn(value);

    if (level === null || level > fullLevel) {
      return `A level is a whole number from 0 to ${fullLevel}.`;
    }
  }

  return null;
};

/**
 * The number a count or level hook shows, or `null` for one that holds no
 * number, which its piece shows as if nothing were wired up.
 */
export const hookNumber = (value: string): number | null => {
  return wholeNumberIn(value);
};
