import type { AgentActivity, AgentStatus, TaskState } from "@punktown/models";

/**
 * Status words written for people glancing at a critter, not for logs. Every
 * surface that shows the household says the same thing, so they live here.
 */
export const critterStatusLabels: Readonly<Record<AgentStatus, string>> = {
  working: "Working",
  blocked: "Needs you",
  complete: "Done",
};

/** What a working critter's agent is doing, in the same words, for a glance. */
export const activityLabels: Readonly<Record<AgentActivity, string>> = {
  reading: "Reading",
  writing: "Writing",
  searching: "Searching",
  running: "Running a command",
  fetching: "Fetching from the web",
  thinking: "Thinking",
};

/** What a glance says of a critter done with its work while some of it waits to be looked over. */
export const toLookOverLabel = "To look over";

/** What a glance says of a critter that has shared its work out and waits for it to come in. */
export const managingLabel = "Managing";

/** What a glance says of a working critter whose agent has said nothing for a long while. */
export const goneQuietLabel = "Gone quiet";

/**
 * What a critter is up to, said in a few words: the tool its agent is using,
 * or what it's doing at its desk, while it works, and otherwise its status. A critter
 * done with its work that has brought some for someone to look over says so,
 * since that work waits on a person as much as a question does, and so does
 * one whose agent has gone quiet, since it may be stuck and need someone. One
 * whose team is still at its work isn't done, though its own agent is resting.
 */
export const statusLabelOf = ({
  status,
  activity,
  errand = null,
  toLookOver = false,
  teamAtWork = false,
  quietSinceMs = null,
}: {
  readonly status: AgentStatus;
  readonly activity: AgentActivity | null;
  /** The tool its agent is using away from its desk, if any. */
  readonly errand?: { readonly tool: string; readonly over: boolean } | null;
  /** Whether finished work of its waits for someone to look it over. */
  readonly toLookOver?: boolean;
  /** Whether critters that work for it are still at parts of its work. */
  readonly teamAtWork?: boolean;
  /** When its runner last heard from its agent, once the agent has gone quiet; `null` otherwise. */
  readonly quietSinceMs?: number | null;
}): string => {
  if (status === "complete" && toLookOver) {
    return toLookOverLabel;
  }

  if (status === "complete" && teamAtWork) {
    return managingLabel;
  }

  if (status === "working" && quietSinceMs !== null) {
    return goneQuietLabel;
  }

  if (status !== "working") {
    return critterStatusLabels[status];
  }

  if (errand !== null && !errand.over) {
    return errand.tool;
  }

  return activity === null ? critterStatusLabels.working : activityLabels[activity];
};

/**
 * The status whose colour a critter wears at a glance. One whose team is at
 * its work is green, as if at work itself, since blue says its work is done.
 */
export const statusToneOf = ({
  status,
  toLookOver = false,
  teamAtWork = false,
}: {
  readonly status: AgentStatus;
  readonly toLookOver?: boolean;
  readonly teamAtWork?: boolean;
}): AgentStatus => (status === "complete" && teamAtWork && !toLookOver ? "working" : status);

/** The parts of a queued task that decide which one a glance names. */
export type GlancedTask = {
  readonly critterId: string | null;
  readonly title: string;
  readonly state: TaskState;
  readonly order: number;
};

/**
 * Which of a critter's tasks a glance names: work in hand, then work waiting,
 * then what it last finished, each in queue order.
 */
const taskPriority: Readonly<Record<TaskState, number>> = {
  active: 0,
  blocked: 0,
  queued: 1,
  done: 2,
  failed: 2,
};

/** What a glance says of a critter that has never had a task. */
export const idleTask = "Nothing queued";

/**
 * The title of the task a critter is on, or would pick up next, so a glance
 * at the household says what each one is for without opening its queue.
 */
export const currentTask = (tasks: readonly GlancedTask[], critterId: string): string => {
  const [first] = tasks
    .filter((task) => task.critterId === critterId)
    .sort((a, b) => taskPriority[a.state] - taskPriority[b.state] || a.order - b.order);

  return first?.title ?? idleTask;
};
