import type { RunAgent } from "../spending/metered";
import type { KeyRing } from "./keyRing";

/**
 * Has `runAgent` use the keys on `ring`. A task comes with its key chosen,
 * since it waited in the queue for one; a small call, such as a chat, gets
 * whichever key is next, and isn't made at all once they're spent. After
 * each call, `tell` hears of a key that's near its quota or past it.
 */
export const keyed = (
  runAgent: RunAgent,
  ring: KeyRing,
  tell: (line: string) => void,
): RunAgent => {
  return async (launch, task) => {
    const choice =
      task.key === undefined
        ? await ring.choose(launch)
        : task.key === null
          ? ({ kind: "own" } as const)
          : ({ kind: "key", key: task.key } as const);

    if (choice.kind === "spent") {
      return { ok: false, summary: choice.why };
    }

    const key = choice.kind === "key" ? choice.key : null;
    const outcome = await runAgent(launch, { ...task, key });
    const warning = key === null ? null : await ring.warning(key).catch(() => null);

    if (warning !== null) {
      tell(warning);
    }

    return outcome;
  };
};
