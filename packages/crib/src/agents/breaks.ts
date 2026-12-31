import type { NeedKind } from "@punktown/models";

import { onBreak } from "../runner/taskQueue";
import type { RunningCrib } from "../runningCrib";

/**
 * How often a critter on a break is looked at again, to see if it's back.
 * A break ends as the clock runs on, which writes nothing, so nothing else
 * would wake the runner.
 */
const breakCheckMs = 2000;

/**
 * Watching for a critter off on a break, so its runner holds its next task
 * until it's back: shows the need it's seeing to as that changes, and looks
 * at the crib again shortly while it's away.
 */
export const watchBreaks = (options: {
  readonly critterId: string;
  /** The need the critter was last shown seeing to. */
  readonly shown: () => NeedKind | null;
  readonly show: (need: NeedKind | null) => void;
  /** Looks at the crib again, to see whether the critter is back. */
  readonly again: () => void;
}) => {
  let check: ReturnType<typeof setTimeout> | null = null;

  return {
    /** Whether the critter is away on a break in `crib`, looking again shortly if it is. */
    away: (crib: RunningCrib): boolean => {
      const need = onBreak(crib, options.critterId, Date.now());

      if (need !== options.shown()) {
        options.show(need);
      }

      if (need !== null && check === null) {
        check = setTimeout(() => {
          check = null;
          options.again();
        }, breakCheckMs);
      }

      return need !== null;
    },
    stop: (): void => {
      if (check !== null) {
        clearTimeout(check);
        check = null;
      }
    },
  };
};
