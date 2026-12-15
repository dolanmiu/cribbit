import type { Inbox } from "./agentTask";

/** An inbox, and how its runner sends to it. */
export type SentInbox = Inbox & {
  readonly send: (message: string) => void;
};

/**
 * An inbox for one task's agent. Messages sent before the agent listens wait
 * for it, since its runner clears each message from the crib as it sends it,
 * and one sent while the agent is still starting would otherwise be lost.
 */
export const createInbox = (): SentInbox => {
  const waiting: string[] = [];
  let hearing: ((message: string) => void) | null = null;

  return {
    listen: (hear) => {
      hearing = hear;
      waiting.splice(0).forEach(hear);

      return () => {
        hearing = null;
      };
    },
    send: (message) => {
      if (hearing === null) {
        waiting.push(message);
      } else {
        hearing(message);
      }
    },
  };
};
