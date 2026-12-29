import type { AgentKey } from "../keys/agentKeys";
import type { KeyChoice, KeyRing } from "../keys/keyRing";
import { type AgentTurns, type GiveBack, keepTurns } from "./agentTurns";

/** How long a key chosen for a task stands before it's chosen again, as others spend meanwhile. */
const freshMs = 10_000;

/** How often a task with no key left looks for one again: next month's, or a quota raised. */
const retryMs = 15_000;

const messageOf = (error: unknown): string => {
  return error instanceof Error ? error.message : String(error);
};

/** A runner's hold on what its next task needs before its agent can start. */
export type AgentReady = {
  /** Whether the agent `launch` starts may start now, asking for whatever it lacks if not. */
  readonly ready: (launch: readonly string[]) => boolean;
  /** What the task starting now has: the turn to give back as it ends, and its key, if any. */
  readonly use: () => { readonly giveBack: GiveBack; readonly key: AgentKey | null };
  /** Gives up whatever no task will use, and stops waiting for more. */
  readonly drop: () => void;
};

type HeldChoice = {
  readonly launch: string;
  readonly choice: KeyChoice;
  readonly untilMs: number;
};

/** Keeps the key a runner's next task is to use, as `keepTurns` keeps its turn. */
const keepKey = (ring: KeyRing | undefined, say: (line: string) => void, again: () => void) => {
  let held: HeldChoice | null = null;
  let asking: { readonly launch: string } | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let told: string | null = null;

  const ask = (from: KeyRing, launch: readonly string[]): void => {
    const asked = { launch: launch.join(" ") };

    asking = asked;
    clearTimeout(timer);
    from
      .choose(launch)
      .catch((error: unknown): KeyChoice => ({ kind: "spent", why: messageOf(error) }))
      .then((choice) => {
        // Dropped, or asked for another agent, while it was being chosen.
        if (asking !== asked) {
          return;
        }

        asking = null;
        held = { ...asked, choice, untilMs: Date.now() + freshMs };

        if (choice.kind === "spent") {
          timer = setTimeout(() => ask(from, launch), retryMs);
        }

        const line = choice.kind === "spent" ? `Waiting for an API key: ${choice.why}` : null;

        if (line !== null && line !== told) {
          say(line);
        }

        told = line;
        again();
      });
  };

  return {
    ready: (launch: readonly string[]): boolean => {
      if (ring === undefined) {
        return true;
      }

      const wanted = launch.join(" ");

      if (held?.launch === wanted && Date.now() < held.untilMs) {
        return held.choice.kind !== "spent";
      }

      if (asking?.launch !== wanted) {
        ask(ring, launch);
      }

      return false;
    },
    isSpent: (): boolean => held?.choice.kind === "spent",
    use: (): AgentKey | null => {
      const key = held?.choice.kind === "key" ? held.choice.key : null;

      held = null;
      return key;
    },
    drop: (): void => {
      clearTimeout(timer);
      asking = null;
      held = null;
      told = null;
    },
  };
};

/**
 * Keeps what a runner's next task needs before its agent starts: an API key
 * with some of its quota left, where the person added any, and this
 * computer's turn to run an agent. The task stays queued meanwhile, `say`
 * tells the person why, and `again` has the runner look again once something
 * changes. A task with no key to use holds no turn, which others could use.
 */
export const keepReady = (
  { turns, keys }: { readonly turns?: AgentTurns; readonly keys?: KeyRing },
  say: (line: string) => void,
  again: () => void,
): AgentReady => {
  const turn = keepTurns(
    turns,
    (atOnce) => say(`Waiting its turn: this computer runs ${atOnce} agents at once at most.`),
    again,
  );
  const key = keepKey(keys, say, again);

  return {
    ready: (launch) => {
      if (key.ready(launch)) {
        return turn.ready();
      }

      if (key.isSpent()) {
        turn.drop();
      }

      return false;
    },
    use: () => ({ giveBack: turn.use(), key: key.use() }),
    drop: () => {
      turn.drop();
      key.drop();
    },
  };
};
