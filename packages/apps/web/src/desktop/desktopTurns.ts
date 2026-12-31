import { invoke } from "@tauri-apps/api/core";

import type { AgentTurns } from "@punktown/crib/agents";

/** What the Rust side says of asking for a turn: the turn, or none while the computer is full. */
type TurnTaken = { readonly turn: string | null; readonly atOnce: number | null };

/** Waits `ms`, or until `signal` aborts, which rejects. */
const pause = (ms: number, signal: AbortSignal): Promise<void> =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);

    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(signal.reason);
      },
      { once: true },
    );
  });

/**
 * This computer's turns to run an agent, taken by the Rust side from the
 * folder every terminal on the computer shares, so one limit holds for them
 * all. While none is free, the window asks again every `retryMs`.
 */
export const desktopTurns = (call: typeof invoke = invoke, retryMs = 1000): AgentTurns => ({
  take: async (signal, waiting) => {
    let told = false;

    for (;;) {
      signal.throwIfAborted();

      const { turn, atOnce } = await call<TurnTaken>("take_agent_turn");

      if (turn !== null) {
        // Given back once; a turn the Rust side can't find is gone already.
        let given = false;

        return () => {
          if (!given) {
            given = true;
            call("give_agent_turn", { turn }).catch(() => {});
          }
        };
      }

      if (!told) {
        told = true;
        waiting(atOnce ?? 0);
      }

      await pause(retryMs, signal);
    }
  },
});
