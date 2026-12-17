/** What a runner does as the agent at work goes quiet, and speaks again. */
export type QuietActions = {
  /** The agent has said nothing since `sinceMs`, for long enough to look stuck. */
  readonly quiet: (sinceMs: number) => void;
  /** The agent that had gone quiet has spoken again. */
  readonly speaks: () => void;
};

/**
 * Watches one task's agent for going quiet. An agent can hang on a dialog it
 * can't show or a network call, or loop without a word, and its critter
 * would otherwise sit at its desk forever, so the household is told, to
 * look in or stop the work. Nothing is stopped here: a long build is quiet
 * too, and only a person can tell the two apart.
 */
export type QuietWatch = {
  /** Hears from the agent, as everything it sends comes in. */
  readonly heard: () => void;
  /**
   * Stops watching while the agent waits on someone's answer, and watches
   * again once it has one. An agent waiting on a person isn't stuck: its
   * critter already shows it needs them.
   */
  readonly pause: () => void;
  readonly resume: () => void;
  /** Stops watching for good, once the agent's work is over. */
  readonly end: () => void;
};

/**
 * Watches for `quietMs` with no word from the agent. An agent at work sends
 * many updates a second, so hearing one only notes the time, and the watch
 * looks again when its time is up.
 */
export const watchForQuiet = (
  actions: QuietActions,
  quietMs: number,
  now: () => number = Date.now,
): QuietWatch => {
  let lastHeardMs = now();
  let isQuiet = false;
  let watching = true;
  let ended = false;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const stopTimer = (): void => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };
  const look = (): void => {
    timer = null;
    const leftMs = lastHeardMs + quietMs - now();

    if (leftMs > 0) {
      timer = setTimeout(look, leftMs);
      return;
    }

    isQuiet = true;
    actions.quiet(lastHeardMs);
  };
  const watch = (): void => {
    stopTimer();

    if (watching && !ended && !isQuiet) {
      timer = setTimeout(look, Math.max(0, lastHeardMs + quietMs - now()));
    }
  };

  watch();

  return {
    heard: () => {
      lastHeardMs = now();

      if (isQuiet && !ended) {
        isQuiet = false;
        actions.speaks();
        watch();
      }
    },
    pause: () => {
      watching = false;
      stopTimer();
    },
    resume: () => {
      watching = true;
      lastHeardMs = now();
      watch();
    },
    end: () => {
      ended = true;
      stopTimer();
    },
  };
};

/**
 * What a runner says and writes as its agent goes quiet and speaks again:
 * a line for whoever watches it work, and `setQuiet` for the meadow.
 */
export const quietLines = (
  say: (line: string) => void,
  setQuiet: (sinceMs: number | null) => void,
  quietFor: string,
): QuietActions => ({
  quiet: (sinceMs) => {
    say(`No word from the agent for ${quietFor}: it may be stuck.`);
    setQuiet(sinceMs);
  },
  speaks: () => {
    say("Heard from the agent again.");
    setQuiet(null);
  },
});

/** A watch kept over one task's agent as it works, such as its time limit. */
export type Watch = Pick<QuietWatch, "pause" | "resume" | "end">;

/**
 * Keeps several watches over one task's agent as one: none of them counts
 * time the agent waits on someone's answer, and all end with its work.
 */
export const watchingAll = (...watches: readonly Watch[]): Watch => ({
  pause: () => watches.forEach((watch) => watch.pause()),
  resume: () => watches.forEach((watch) => watch.resume()),
  end: () => watches.forEach((watch) => watch.end()),
});
