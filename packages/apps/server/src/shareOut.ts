import { createHash } from "node:crypto";

/** How much `serverId` wants `cribId`: the same on every server, and unrelated to any other pair. */
const weightOf = (serverId: string, cribId: string): string =>
  createHash("sha256").update(`${serverId}\n${cribId}`).digest("hex");

/**
 * The hosted cribs this server runs, out of `cribIds`, when `servers` are the
 * servers running: each crib goes to whichever server wants it most
 * (rendezvous hashing). Every server works the same answer out on its own,
 * from the same roster, so they agree without talking. A server joining takes
 * only the cribs it now wants most, and one leaving hands only its own on,
 * so the rest stay where they are.
 */
export const cribsFor = (
  serverId: string,
  servers: readonly string[],
  cribIds: readonly string[],
): readonly string[] => {
  const everyone = servers.includes(serverId) ? servers : [...servers, serverId];

  return cribIds.filter((cribId) => {
    const [first] = everyone
      .map((id) => ({ id, weight: weightOf(id, cribId) }))
      .sort((a, b) => b.weight.localeCompare(a.weight) || a.id.localeCompare(b.id));

    return first.id === serverId;
  });
};
