import type { AgentStatus } from "@punktown/models";

import { eatenPerMinute, type MealStage } from "../food/meal";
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

/**
 * Change per meadow hour: up while the critter tends the need, down
 * otherwise. Hunger, while a meal's under way, holds as it's made and comes
 * back as it's eaten.
 */
const hourlyChange = (
  kind: NeedKind,
  status: AgentStatus,
  tending: NeedKind | null,
  meal: MealStage | null,
): number => {
  const spec = needSpecs[kind];

  if (kind === "hunger" && meal !== null) {
    return meal === "eat" ? eatenPerMinute * minutesPerHour : 0;
  }

  return kind === tending
    ? spec.refillPerHour
    : -spec.drainPerHour * (statusDrain[status][kind] ?? 1);
};

/** The need a critter left to itself would go and see to now, if any is low enough. */
export const findNeglectedNeed = (levels: NeedLevels): NeedKind | null => {
  const lowest = findLowestNeed(levels);

  return levels[lowest] < tendBelow ? lowest : null;
};

/**
 * When a critter may go off to see to a need. One whose agent does real work
 * takes its breaks between tasks, never in the middle of one, so a critter
 * away from its desk is never mistaken for an agent sitting idle, and its
 * runner holds the next task until the break is over. A critter with no agent
 * (one with no home, which no terminal runs) has nothing to hold up, so it
 * takes a break whenever it likes, as a life-sim resident does.
 */
export type Breaks = "anytime" | "between tasks";

/** When `critter` takes its breaks, by whether an agent works for it. */
export const breaksOf = (critter: { readonly home: string | null }): Breaks => {
  return critter.home === null ? "anytime" : "between tasks";
};

/** Whether a critter whose agent is `status` may start a break now. */
export const mayStartBreak = (status: AgentStatus, breaks: Breaks): boolean => {
  return breaks === "anytime" || status === "complete";
};

/**
 * Moves a critter's needs on by one meadow minute. Every need drains at a pace
 * set by the agent's status, except the one being tended, which refills until
 * topped up. Then, like a life-sim resident, a critter with nothing in hand goes
 * to see to its lowest need once that is nearly empty, if `breaks` lets it.
 *
 * A critter making a meal (at `meal`'s stage this minute) is seeing to its
 * hunger from the fridge to the sink, however full it is by the end. One
 * someone sent to see to a need (`ordered` this minute) sees to that one,
 * whatever else it was doing, until its errand is over.
 */
export const passMinute = (
  needs: CritterNeeds,
  status: AgentStatus,
  breaks: Breaks,
  meal: MealStage | null = null,
  ordered: NeedKind | null = null,
): CritterNeeds => {
  const tending = meal === null ? (ordered ?? needs.tending) : needs.tending;
  const levels = Object.fromEntries(
    needOrder.map((kind) => {
      const next = needs.levels[kind] + hourlyChange(kind, status, tending, meal) / minutesPerHour;

      return [kind, Math.min(100, Math.max(0, next))];
    }),
  ) as NeedLevels;

  if (meal !== null) {
    return { levels, tending: "hunger" };
  }

  if (ordered !== null) {
    return { levels, tending: ordered };
  }

  const stillTending =
    needs.tending !== null && levels[needs.tending] < tendUntil ? needs.tending : null;

  return {
    levels,
    tending: stillTending ?? (mayStartBreak(status, breaks) ? findNeglectedNeed(levels) : null),
  };
};
