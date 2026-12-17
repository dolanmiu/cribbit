/** What a wait came to when its answer didn't: too long, or the task stopped first. */
export type Unanswered = "late" | "stopped";

/**
 * Waits for `answer`, but no longer than `ms`, and not past `signal`
 * aborting, so an agent that never answers can't hold its critter forever.
 * A late answer is ignored, and so is its failure.
 */
export const waitAtMost = <T>(
  answer: Promise<T>,
  ms: number,
  signal: AbortSignal,
): Promise<T | Unanswered> => {
  // What it comes to after the wait is over goes unheard, and isn't an error.
  answer.catch(() => {});

  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      resolve("stopped");
      return;
    }

    const finish = (then: () => void): void => {
      clearTimeout(timer);
      signal.removeEventListener("abort", onAbort);
      then();
    };
    const onAbort = (): void => finish(() => resolve("stopped"));
    const timer = setTimeout(() => finish(() => resolve("late")), ms);

    signal.addEventListener("abort", onAbort, { once: true });
    answer.then(
      (value) => finish(() => resolve(value)),
      (error: unknown) => finish(() => reject(error)),
    );
  });
};
