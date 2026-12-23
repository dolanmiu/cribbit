/**
 * Who has called on a critter at its desk, and whether it has its hands free
 * to talk to them. Its tools and its visitors take turns for its attention.
 */
export type Callers = {
  /** Takes a tool in hand; the function it returns puts it down again, and may be called twice. */
  readonly takeUp: () => () => void;
  /** Settles once nobody is at its desk waiting on an answer. */
  readonly gone: () => Promise<void>;
  /**
   * Has the critter answer a visitor once it has put down any tool in hand,
   * keeping its next tool waiting until it has. Fails if `signal` aborts
   * before then, as when the visitor gives up waiting.
   */
  readonly receive: <Answer>(signal: AbortSignal, answer: () => Promise<Answer>) => Promise<Answer>;
};

/**
 * Keeps a critter's callers. A visitor goes ahead of tools still waiting to
 * be used, but never cuts one short.
 *
 * A critter that's out asking somebody something itself, or has come to you
 * with a question, puts its hands down as it does (`takeUp`'s function) and
 * answers from where it stands. Otherwise two critters asking each other at
 * once would each wait at the other's desk for good.
 */
export const createCallers = (): Callers => {
  const waiting = new Set<Promise<unknown>>();
  let inHand: Promise<void> = Promise.resolve();

  return {
    takeUp: () => {
      let putDown = (): void => {};

      inHand = new Promise((resolve) => {
        putDown = resolve;
      });

      return putDown;
    },

    gone: async () => {
      while (waiting.size > 0) {
        await Promise.allSettled([...waiting]);
      }
    },

    receive: (signal, answer) => {
      const free = inHand;
      const visit = new Promise<void>((resolve, reject) => {
        const leave = (): void => reject(new Error("The visitor left before it was answered."));

        if (signal.aborted) {
          leave();
          return;
        }

        signal.addEventListener("abort", leave, { once: true });
        free.then(resolve).finally(() => signal.removeEventListener("abort", leave));
      }).then(answer);

      waiting.add(visit);
      visit.then(
        () => waiting.delete(visit),
        () => waiting.delete(visit),
      );

      return visit;
    },
  };
};
