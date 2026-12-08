/** Starts running one crib, and returns how to stop, which never fails. */
export type RunCrib = (cribId: string, onError: (error: unknown) => void) => () => Promise<void>;

export type CribHostOptions = {
  readonly run: RunCrib;
  /**
   * How long to wait before running a crib again after its watch failed. A
   * crib that is no longer hosted drops out of the hosted list before then,
   * so this only retries a crib that failed for some other reason, such as a
   * dropped connection.
   */
  readonly retryAfterMs: number;
  readonly log: (line: string) => void;
};

/** Runs the hosted cribs, keeping that set in step with the database. */
export type CribHost = {
  /** Runs exactly `cribIds` from now on: starts any new ones, and stops any no longer hosted. */
  readonly host: (cribIds: readonly string[]) => void;
  /** Stops every crib, handing back each one's critters at once. */
  readonly stop: () => Promise<void>;
};

/** One crib being run, until it stops or fails. */
type Running = {
  stop: () => Promise<void>;
  failed: boolean;
};

const reasonOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

/**
 * Keeps every hosted crib running, and only those. Each crib runs on its own,
 * so one that fails, because its owner deleted it, say, leaves the rest
 * running. A crib that fails while still hosted is tried again after
 * `retryAfterMs`.
 */
export const createCribHost = ({ run, retryAfterMs, log }: CribHostOptions): CribHost => {
  const running = new Map<string, Running>();
  const retries = new Map<string, ReturnType<typeof setTimeout>>();
  let wanted = new Set<string>();
  let stopped = false;

  const stopRunning = (crib: Running): void => {
    crib.stop().catch((error: unknown) => log(`Couldn't leave a crib: ${reasonOf(error)}`));
  };

  const fail = (cribId: string, crib: Running, error: unknown): void => {
    // Every part of a crib's watch reports the same failure.
    if (crib.failed) {
      return;
    }

    crib.failed = true;
    log(`Crib ${cribId} stopped running: ${reasonOf(error)}`);

    if (running.get(cribId) === crib) {
      running.delete(cribId);
    }

    stopRunning(crib);

    if (!stopped) {
      retries.set(
        cribId,
        setTimeout(() => {
          retries.delete(cribId);
          reconcile();
        }, retryAfterMs),
      );
    }
  };

  const start = (cribId: string): void => {
    const crib: Running = { stop: async () => {}, failed: false };

    log(`Running crib ${cribId}`);
    running.set(cribId, crib);
    crib.stop = run(cribId, (error) => fail(cribId, crib, error));

    // It failed before it could be stopped, so stop it now.
    if (crib.failed) {
      stopRunning(crib);
    }
  };

  const reconcile = (): void => {
    if (stopped) {
      return;
    }

    for (const [cribId, crib] of running) {
      if (!wanted.has(cribId)) {
        log(`Crib ${cribId} is no longer hosted`);
        running.delete(cribId);
        stopRunning(crib);
      }
    }

    // A crib that stops being hosted is often refused a moment before the
    // list of hosted cribs catches up, so it is waiting to be tried again.
    for (const [cribId, timer] of retries) {
      if (!wanted.has(cribId)) {
        log(`Crib ${cribId} is no longer hosted`);
        clearTimeout(timer);
        retries.delete(cribId);
      }
    }

    for (const cribId of wanted) {
      if (!running.has(cribId) && !retries.has(cribId)) {
        start(cribId);
      }
    }
  };

  return {
    host: (cribIds) => {
      wanted = new Set(cribIds);
      reconcile();
    },
    stop: async () => {
      stopped = true;
      retries.forEach((timer) => clearTimeout(timer));
      retries.clear();
      const leaving = [...running.values()].map((crib) => crib.stop());

      running.clear();
      await Promise.all(leaving);
    },
  };
};
