import type { CutShort } from "../runner/reviews";

/**
 * How long one task's agent may work, as its crib's owner limits it. An agent
 * that loops, or waits on something it can't show, would otherwise hold its
 * critter all day, so running out of time stops the work.
 */
export type TimeLimit = {
  /**
   * Follows the crib's limit as it now stands, in minutes or `null` for none.
   * The owner may change it while the task runs, and the work then runs to
   * the new limit, counted from when it started.
   */
  readonly look: (minutes: number | null) => void;
  /**
   * Stops counting while the agent waits on a person's answer, and counts on
   * once it has one. Waiting on someone isn't runaway work: the meadow
   * already shows the critter needs them.
   */
  readonly pause: () => void;
  readonly resume: () => void;
  /** The limit the work ran out of, for its end to say, or `null` while it hasn't. */
  readonly ranOut: () => CutShort | null;
  /** Stops counting for good, once the task is over. */
  readonly end: () => void;
};

/**
 * Counts one task's working time against the crib's limit, calling `stop`
 * once if it runs out.
 */
export const createTimeLimit = (stop: () => void, now: () => number = Date.now): TimeLimit => {
  let limit: number | null = null;
  // Time worked before the last pause, and when the agent last started working again.
  let spentMs = 0;
  let since: number | null = now();
  let ranOut: number | null = null;
  let ended = false;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const arm = (): void => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }

    if (limit === null || since === null || ranOut !== null || ended) {
      return;
    }

    const minutes = limit;
    const leftMs = minutes * 60_000 - (spentMs + now() - since);

    timer = setTimeout(
      () => {
        timer = null;
        ranOut = minutes;
        stop();
      },
      Math.max(0, leftMs),
    );
  };

  return {
    look: (minutes) => {
      if (minutes !== limit) {
        limit = minutes;
        arm();
      }
    },
    pause: () => {
      if (since !== null) {
        spentMs += now() - since;
        since = null;
        arm();
      }
    },
    resume: () => {
      if (since === null) {
        since = now();
        arm();
      }
    },
    ranOut: () => (ranOut === null ? null : { by: "limit", minutes: ranOut }),
    end: () => {
      ended = true;
      arm();
    },
  };
};
