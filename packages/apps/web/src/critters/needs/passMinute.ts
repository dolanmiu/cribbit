import type { AgentStatus } from "@cribbit/core/domain";

import {
  type CritterNeeds,
  findLowestNeed,
  type NeedKind,
  type NeedLevels,
  needOrder,
  needSpecs,
  statusDrain,
  tendBelow,
  tendUntil,
} from "./needs";

const minutesPerHour = 60;

/** Change per meadow hour: up while the critter tends the need, down otherwise. */
function hourlyChange(kind: NeedKind, status: AgentStatus, tending: NeedKind | null): number {
  const spec = needSpecs[kind];

  return kind === tending
    ? spec.refillPerHour
    : -spec.drainPerHour * (statusDrain[status][kind] ?? 1);
}

/** The need a critter left to itself would go and see to now, if any is low enough. */
function findNeglectedNeed(levels: NeedLevels): NeedKind | null {
  const lowest = findLowestNeed(levels);

  return levels[lowest] < tendBelow ? lowest : null;
}

/**
 * Moves a critter's needs on by one meadow minute. Every need drains at a pace
 * set by the agent's status, except the one being tended, which refills until
 * topped up. Then, like a life-sim resident, a critter with nothing in hand goes
 * to see to its lowest need once that is nearly empty.
 */
export function passMinute(needs: CritterNeeds, status: AgentStatus): CritterNeeds {
  const levels = Object.fromEntries(
    needOrder.map((kind) => {
      const next = needs.levels[kind] + hourlyChange(kind, status, needs.tending) / minutesPerHour;

      return [kind, Math.min(100, Math.max(0, next))];
    }),
  ) as NeedLevels;

  const stillTending =
    needs.tending !== null && levels[needs.tending] < tendUntil ? needs.tending : null;

  return { levels, tending: stillTending ?? findNeglectedNeed(levels) };
}
