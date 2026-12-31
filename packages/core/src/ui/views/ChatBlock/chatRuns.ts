import type { BlockData } from "@punktown/crib/views";

import { dateOf, dayOf } from "../words";

export type Message = BlockData<"chat">["messages"][number];

/** What one person said in one go, which carries their name once. */
export type Run = {
  readonly key: string;
  readonly from: string;
  readonly mine: boolean;
  readonly at: Date;
  readonly messages: readonly Message[];
  /** Whether it's the first of its day, which the day is written above. */
  readonly opensDay: boolean;
};

/** A quiet this long starts a new run, even from the same person. */
const pause = 10 * 60_000;

/** Gathers messages, oldest first, into runs. */
export const runsOf = (messages: readonly Message[]): readonly Run[] => {
  return messages.reduce<Run[]>((runs, message) => {
    const last = runs.at(-1);
    const at = dateOf(message.at);
    const lastAt = last && dateOf(last.messages.at(-1)?.at ?? message.at);
    const opensDay = !lastAt || dayOf(lastAt) !== dayOf(at);

    if (
      last &&
      lastAt &&
      !opensDay &&
      last.from === message.from &&
      at.getTime() - lastAt.getTime() < pause
    ) {
      return [...runs.slice(0, -1), { ...last, messages: [...last.messages, message] }];
    }

    return [
      ...runs,
      {
        key: message.id,
        from: message.from,
        mine: message.mine,
        at,
        messages: [message],
        opensDay,
      },
    ];
  }, []);
};
