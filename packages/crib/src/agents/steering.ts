import type { QueuedTask, StoredMessage } from "../runningCrib";
import type { Inbox } from "./agentTask";
import { createInbox } from "./inbox";

/** What a runner does as people in the crib steer the task under way. */
export type SteeringActions = {
  /** Clears a message from the crib once it has gone to the agent. */
  readonly heard: (message: StoredMessage) => void;
  /** Stops the agent, for the task to end as stopped. */
  readonly stop: () => void;
};

/** What people in the crib ask of one task under way, as its runner follows it. */
export type Steering = {
  /** The messages for the task's agent. */
  readonly inbox: Inbox;
  /** Looks at the task as the crib now shows it, handing over a new message or stopping it. */
  readonly look: (task: QueuedTask | undefined) => void;
  /** Whether someone stopped the task, so its end can say so. */
  readonly stopped: () => boolean;
};

/**
 * Follows one task under way for what people ask of it. The crib may show
 * a message or a stop more than once before the runner's own writes land,
 * so each message goes to the agent once, by its id, and a stop stops it once.
 * One left while the task waited for its parts is `inPrompt`: the agent is
 * woken with it, so it only needs clearing.
 */
export const createSteering = (
  actions: SteeringActions,
  inPrompt: StoredMessage | null = null,
): Steering => {
  const inbox = createInbox();
  const handed = new Set<string>();
  let stopped = false;

  if (inPrompt !== null) {
    handed.add(inPrompt.id);
    actions.heard(inPrompt);
  }

  return {
    inbox,
    look: (task) => {
      const message = task?.message ?? null;

      if (message !== null && !handed.has(message.id)) {
        handed.add(message.id);
        inbox.send(message.text);
        actions.heard(message);
      }

      if ((task?.stop ?? null) !== null && !stopped) {
        stopped = true;
        actions.stop();
      }
    },
    stopped: () => stopped,
  };
};
