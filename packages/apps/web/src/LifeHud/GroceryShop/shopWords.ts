import {
  type Basket,
  basketLines,
  grocerySpecs,
  type Keeping,
  type Larder,
  larderKept,
  larderRoom,
  type OrderHitches,
} from "@punktown/crib";
import type { Delivery } from "@punktown/crib/firestore";
import type { FurnitureKind } from "@punktown/models";

/** Where each way of keeping food is kept, as the shop names it. */
export const keptIn: Readonly<Record<Keeping, string>> = {
  chilled: "fridge",
  frozen: "freezer",
  dry: "pantry",
};

/** What a crib with nowhere to keep something is told to buy, and why. */
const nowhere: Readonly<Record<Keeping, string>> = {
  chilled: "Nothing to keep things cold in: put a fridge in the town first.",
  frozen: "Nothing to keep things frozen in: put a freezer in the town first.",
  dry: "Nowhere to keep dry food: put a pantry in the town first.",
};

/** How full one way of keeping food is, and how full the basket would leave it. */
export type RoomLine = {
  readonly keeping: Keeping;
  readonly kept: number;
  readonly adding: number;
  readonly room: number;
};

/** How full the crib's fridges, freezers and pantries are, with the basket put away. */
export const roomLines = (
  basket: Basket,
  larder: Larder,
  kinds: readonly FurnitureKind[],
): RoomLine[] => {
  const room = larderRoom(kinds);
  const kept = larderKept(larder);
  const adding = larderKept(basket);
  const order: readonly Keeping[] = ["chilled", "frozen", "dry"];

  return order.map((keeping) => ({
    keeping,
    kept: kept[keeping],
    adding: adding[keeping],
    room: room[keeping],
  }));
};

const plural = (count: number, one: string, many = `${one}s`): string => {
  return `${count} ${count === 1 ? one : many}`;
};

/** Why the basket can't go through yet, a line for each reason. */
export const hitchLines = (hitches: OrderHitches, lines: readonly RoomLine[]): string[] => {
  return [
    ...(hitches.short > 0
      ? [`That's ${plural(hitches.short, "acorn")} more than the town has.`]
      : []),
    ...hitches.overfull.map(({ keeping, over }) => {
      const room = lines.find((line) => line.keeping === keeping)?.room ?? 0;

      return room === 0
        ? nowhere[keeping]
        : `${plural(over, "thing")} more than the ${keptIn[keeping]} has room for.`;
    }),
  ];
};

/** "the fridge", "the fridge and the pantry", "the fridge, the freezer and the pantry". */
const places = (keepings: readonly Keeping[]): string => {
  const named = keepings.map((keeping) => `the ${keptIn[keeping]}`);

  return named.length <= 1
    ? (named[0] ?? "")
    : `${named.slice(0, -1).join(", ")} and ${named.at(-1)}`;
};

/** What the shop says once an order has come: how much was put away where, and what wasn't. */
export const deliveryLine = (delivery: Delivery): string => {
  const lines = basketLines(delivery.delivered);
  const count = lines.reduce((sum, { count: each }) => sum + each, 0);
  const keepings = (["chilled", "frozen", "dry"] as const).filter((keeping) =>
    lines.some(({ kind }) => grocerySpecs[kind].keeping === keeping),
  );
  const refused =
    delivery.refused === null
      ? ""
      : `The town ran short of acorns at the ${grocerySpecs[delivery.refused].name.toLowerCase()}, so the rest is still in the basket.`;

  if (count === 0) {
    return refused;
  }

  return [
    `Delivered! ${plural(count, "grocery", "groceries")} put away in ${places(keepings)}.`,
    refused,
  ]
    .filter((line) => line !== "")
    .join(" ");
};
