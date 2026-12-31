import { isMealUnderWay, isWaiting, mayStartBreak, orderedPieceAt } from "@punktown/crib";

import type { Critter } from "../../../critters/critter";

/**
 * What a piece's card says of a critter sent to it: that it's there now, or
 * why it hasn't come yet. A critter goes only once it's free, after the meal
 * it's making or, for a critter with an agent, the task its agent is on, so
 * the card says which it's waiting for. A critter `here` of its own accord
 * is there too; nothing for one nobody sent here.
 */
export const errandNote = (
  critter: Critter,
  pieceId: string,
  minute: number,
  here: boolean,
): string | null => {
  const { name, order, meal, status, breaks } = critter;

  if (orderedPieceAt(order, minute) === pieceId || (here && !isWaiting(order))) {
    return `${name} is here now.`;
  }

  if (!isWaiting(order) || order.furnitureId !== pieceId) {
    return null;
  }

  if (isMealUnderWay(meal, minute)) {
    return `${name} will come once it's eaten.`;
  }

  return mayStartBreak(status, breaks)
    ? `${name} is on the way.`
    : `${name} will come once its agent finishes this task.`;
};
