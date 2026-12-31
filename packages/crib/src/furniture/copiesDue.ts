import type { KeptElsewhere } from "@punktown/models";

import type { QueuedTask } from "../runningCrib";
import { stillToDo } from "./hookTasks";

/** Something a critter's agent copies from where it's kept: a board, or a note. */
export type KeptCopy = {
  /** What its last copy is remembered by. */
  readonly key: string;
  /** The task that asks for it to be copied again. */
  readonly title: string;
  readonly keptIn: KeptElsewhere | null;
  /** When it was last copied, or `null` if it hasn't been. */
  readonly copiedAtMs: number | null;
};

/**
 * Which of `copies` `critterId`'s agent is due to copy again at `nowMs`: each
 * one it copies, on a schedule, whose time has come and that isn't already
 * waiting to be done. As with hooks, one is due `everyMinutes` after it was
 * last copied or last asked for, whichever is later, since every copy is an
 * agent's turn.
 */
export const copiesDue = (
  copies: readonly KeptCopy[],
  crib: {
    readonly tasks: readonly QueuedTask[];
    readonly critterId: string;
    readonly nowMs: number;
    readonly lastAsked: ReadonlyMap<string, number>;
  },
): { readonly key: string; readonly title: string }[] => {
  const { tasks, critterId, nowMs, lastAsked } = crib;
  const waiting = new Set(
    tasks
      .filter((task) => task.critterId === critterId && stillToDo.has(task.state))
      .map(({ title }) => title),
  );

  return copies.flatMap(({ key, title, keptIn, copiedAtMs }) => {
    if (
      keptIn === null ||
      keptIn.critterId !== critterId ||
      keptIn.everyMinutes === 0 ||
      copiedAtMs === null
    ) {
      return [];
    }

    const since = Math.max(copiedAtMs, lastAsked.get(key) ?? copiedAtMs);

    return nowMs >= since + keptIn.everyMinutes * 60_000 && !waiting.has(title)
      ? [{ key, title }]
      : [];
  });
};
