import { limits, type SpendCost } from "@punktown/models";

import type { AgentTask } from "../agents/agentTask";
import type { QueuedTask, RunningCrib } from "../runningCrib";
import { partsNews, workLeft } from "./partsNews";
import { addCosts } from "./spend";

/**
 * The first try at the work `task` takes up again, back along `followUpOf`,
 * or `task` itself for new work. Each try at a crewmate's work is done where
 * the first was, on its branch, so work sent back or tried again carries on
 * from what the last try left rather than starting afresh beside it.
 */
export const firstTryOf = (task: QueuedTask, crib: Pick<RunningCrib, "tasks">): QueuedTask => {
  const back = (from: QueuedTask, seen: ReadonlySet<string>): QueuedTask => {
    const earlier = crib.tasks.find(({ id }) => id === from.followUpOf);

    return earlier === undefined || seen.has(earlier.id)
      ? from
      : back(earlier, new Set([...seen, earlier.id]));
  };

  return back(task, new Set([task.id]));
};

/** The agent a session belongs to, as a task keeps it: the command that started it. */
export const launchKey = (launch: readonly string[]): string =>
  launch.join(" ").slice(0, limits.launch);

/**
 * What the tries at some work that worked in `session`, back from `latest`,
 * cost between them, in the currency the first says, for another try that
 * picks it up to count only its own work. A try nobody measured adds nothing.
 */
const costSoFar = (
  latest: QueuedTask,
  session: string,
  tasks: readonly QueuedTask[],
): SpendCost | null => {
  const back = (from: QueuedTask | undefined, tries: QueuedTask[]): QueuedTask[] =>
    from === undefined || from.session?.id !== session || tries.includes(from)
      ? tries
      : back(
          tasks.find(({ id }) => id === from.followUpOf),
          [...tries, from],
        );

  return addCosts(back(latest, []).map(({ spent }) => spent?.cost ?? null));
};

/**
 * What an agent that shared a job out hears as it's woken: how its parts
 * stand, in the conversation it had, so it goes on from what it was thinking.
 */
const wake = (
  task: QueuedTask,
  crib: Pick<RunningCrib, "tasks" | "critters">,
  launch: readonly string[],
  spent: SpendCost | null,
): AgentTask["resume"] => {
  const { session } = task;

  return session === null || session.agent !== launchKey(launch)
    ? undefined
    : {
        sessionId: session.id,
        prompt: partsNews(task, crib),
        spentBefore: addCosts([costSoFar(task, session.id, crib.tasks), spent]),
      };
};

/**
 * The conversation an agent picks up rather than start afresh, where the same
 * agent had it, since a session means nothing to another:
 *
 * - **Its own**, for a job that waited for its parts, which hears how they
 *   went. `spent` is what the job has cost since it was first taken up.
 * - **The earlier try's**, for another try at some work. The agent then needs
 *   telling only what's new: that its work was sent back and what's left, or
 *   that it stopped before it finished. Its runner only ever picks one up for
 *   a try someone asked for.
 */
export const pickUp = (
  task: QueuedTask,
  crib: Pick<RunningCrib, "tasks" | "critters">,
  launch: readonly string[],
  spent: SpendCost | null = null,
): AgentTask["resume"] => {
  if (task.session !== null) {
    return wake(task, crib, launch, spent);
  }

  const earlier = crib.tasks.find(({ id }) => id === task.followUpOf);
  const session = earlier?.session ?? null;

  if (earlier === undefined || session === null || session.agent !== launchKey(launch)) {
    return undefined;
  }

  const manager = crib.critters.find(({ id }) => task.partOf !== null && id === task.queuedBy);

  return {
    sessionId: session.id,
    prompt: [
      ...(earlier.message === null
        ? []
        : [
            `Someone also told you this before you stopped, which you never heard: ${earlier.message.text}`,
          ]),
      earlier.state === "done"
        ? `${manager?.name ?? "Someone"} looked your work over and sent it back. What's left to do: ${workLeft(task)}`
        : "Your work stopped before it finished, so look at what you left first, since you may " +
          `have stopped partway through a change. Then carry on: ${workLeft(task)}`,
    ].join("\n\n"),
    spentBefore: costSoFar(earlier, session.id, crib.tasks),
  };
};
