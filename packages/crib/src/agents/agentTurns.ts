/** Hands a turn back once its agent is done, so another can start. Calling it again does nothing. */
export type GiveBack = () => void;

/**
 * This computer's share of agents at work at once. Every runner on it takes
 * a turn before it starts a task's agent, and gives it back as the task
 * ends, so a computer running many checkouts, or crews, keeps to the number
 * its owner chose rather than starting every agent together.
 */
export type AgentTurns = {
  /**
   * Waits for a turn, calling `waiting` once, with how many agents the
   * computer runs at once, if none is free now. Rejects if `signal` aborts
   * before one is.
   */
  readonly take: (signal: AbortSignal, waiting: (atOnce: number) => void) => Promise<GiveBack>;
};

/** A runner's hold on a turn for its next task. */
export type TurnKeeper = {
  /** Whether a turn is in hand for the next task, asking for one if not. */
  readonly ready: () => boolean;
  /** The turn in hand, for the task starting now to give back as it ends. */
  readonly use: () => GiveBack;
  /** Gives back a turn no task will use, and stops waiting for one. */
  readonly drop: () => void;
};

const nothingToGiveBack: GiveBack = () => {};

/**
 * Keeps one turn at a time for a runner's next task, asking once and
 * waiting while none is free, then calling `granted` so the runner looks
 * again. With no `turns`, every task is ready at once.
 */
export const keepTurns = (
  turns: AgentTurns | undefined,
  waiting: (atOnce: number) => void,
  granted: () => void,
): TurnKeeper => {
  let held: GiveBack | null = null;
  let asking: AbortController | null = null;

  const ask = (from: AgentTurns): void => {
    const controller = new AbortController();

    asking = controller;
    from.take(controller.signal, waiting).then(
      (giveBack) => {
        // Dropped while the turn was on its way: nothing will use it.
        if (controller.signal.aborted) {
          giveBack();
          return;
        }

        asking = null;
        held = giveBack;
        granted();
      },
      () => {
        if (asking === controller) {
          asking = null;
        }
      },
    );
  };

  return {
    ready: () => {
      if (turns === undefined || held !== null) {
        return true;
      }

      if (asking === null) {
        ask(turns);
      }

      return false;
    },
    use: () => {
      const giveBack = held ?? nothingToGiveBack;

      held = null;
      return giveBack;
    },
    drop: () => {
      asking?.abort();
      asking = null;
      held?.();
      held = null;
    },
  };
};
