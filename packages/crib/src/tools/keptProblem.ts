import { hookMinutes, type KeptElsewhere, limits } from "@punktown/models";

/**
 * What's wrong with where something an agent copies is kept, and how it's
 * copied, or `null` if nothing is. The address is a link players open, so it
 * must be a web address: never `javascript:` or `data:`.
 */
export const keptProblem = (
  { where, wiring, everyMinutes }: Omit<KeptElsewhere, "critterId">,
  what: "board" | "note",
): string | null => {
  if (!/^https?:\/\/\S+$/.test(where) || where.length > limits.url) {
    return `Say where the ${what} is kept as its web address, starting http:// or https://.`;
  }

  if (wiring.length === 0 || wiring.length > limits.wiring) {
    return `Say how you copy it, in up to ${limits.wiring} characters.`;
  }

  return everyMinutes !== 0 && (everyMinutes < hookMinutes.least || everyMinutes > hookMinutes.most)
    ? `every_minutes is 0, or from ${hookMinutes.least} to ${hookMinutes.most}.`
    : null;
};
