import { teamOf } from "../hires/hires";
import type { QueuedTask, RunningCrib } from "../runningCrib";
import { isDeepest, partsOf } from "./parts";
import { partsNews, workLeft } from "./partsNews";

/** What a task's prompt is written from. */
export type PromptedCrib = Pick<RunningCrib, "tasks" | "critters" | "hires">;

const nameOf = ({ critters }: PromptedCrib, critterId: string | null, unknown: string): string =>
  critters.find(({ id }) => id === critterId)?.name ?? unknown;

/** What a task that only looks into something tells its agent first. */
const lookingBrief =
  "This is a question to look into, not a change. Read and search all you need, but don't " +
  "edit any file or run anything that changes something: you won't be allowed to. File what " +
  "you found as a note with write_note, named after the question, where the town has a " +
  "filing cabinet, then end with what you found in a few lines.";

/**
 * What every task tells its agent last. Each agent starts knowing nothing the
 * earlier ones learned, so it reads what its critter remembers, and keeps
 * what a later task would want to know (`registerMemoryTools`).
 */
const memoryBrief =
  "Before you start, read what you remember from earlier tasks with read_memory. Before you " +
  "end, if you learned something a later task would want to know, keep it with write_memory.";

/** What a task tells its agent where there's another critter it could ask. */
const askingBrief =
  "If another critter in the household would know something you need, list_critters says who " +
  "they are, and ask_critter asks one.";

/**
 * What a part of a manager's job tells its agent: whose job it's a part of,
 * what that is, and that its manager reads what it ends with. It starts with
 * no memory of the job, so this and its instructions are all it knows of it.
 */
const partBrief = (task: QueuedTask, crib: PromptedCrib): string => {
  const manager = nameOf(crib, task.queuedBy, "Your manager");
  const job = crib.tasks.find(({ id }) => id === task.partOf);

  return (
    `This is a part of a bigger job that ${manager}, the critter you work for, has` +
    `${job === undefined ? "" : `: “${job.title}”`}. Do your part and leave the rest to ` +
    `${manager}, whose agent reads what you end with: say what you did, what you found out that ` +
    "the rest of the job needs, and anything you couldn't do."
  );
};

/**
 * What a critter with others working for it is told of them: who they are,
 * and when to share its work out rather than do it. It does the work itself
 * unless that's too big or too vague for one agent, since every part handed
 * over is another agent starting from nothing, and somebody's time and money.
 */
const teamBrief = (task: QueuedTask, crib: PromptedCrib): string | null => {
  const team = teamOf(crib.hires, task.critterId ?? "");

  if (team.length === 0 || isDeepest(task, crib)) {
    return null;
  }

  return [
    `You manage other critters, each an agent of its own:\n\n${team
      .map(
        ({ hired, job }) => `- ${nameOf(crib, hired, "A critter")} (critter_id ${hired}): ${job}`,
      )
      .join("\n")}`,
    "Do this work yourself if one agent can do it well in one go: that's quickest. If it's too " +
      "big for that, or too vague to start on, work out what's really wanted first, then split " +
      "it into parts that each stand alone, and give each to whoever's job it suits with " +
      "delegate. They know nothing of this but what you write, so say what the part is for, " +
      "everything it needs, and how you'll both know it's done. Parts that don't need each " +
      "other are done at once. Keep what only you can do, and anything smaller than explaining it.",
    "Once you've shared out all you can, end your turn, saying what you're waiting for. Don't " +
      "wait or keep checking: you're woken here with what each of them did once it's all in, " +
      "to check it, send back what falls short, and finish the job.",
  ].join("\n\n");
};

/** The work a task asks its agent for, new or taken up again. */
const workFor = (task: QueuedTask, crib: PromptedCrib): string => {
  const earlier = crib.tasks.find(({ id }) => id === task.followUpOf);
  const asker = nameOf(crib, task.queuedBy, "Another critter");

  if (earlier === undefined) {
    return task.queuedBy === null
      ? workLeft(task)
      : `${asker}, another critter's agent in this PunkTown household, queued this task for you: ${workLeft(task)}`;
  }

  return [
    `This takes up earlier work in this checkout again. The earlier task was: ${workLeft(earlier)}`,
    earlier.state === "done"
      ? `When it finished, its agent said:\n\n${earlier.report ?? "Done."}`
      : `It didn't finish:\n\n${earlier.report ?? "It stopped before it finished."}\n\n` +
        "Look at what it left before you start, since it may have stopped partway through a change.",
    ...(earlier.message === null
      ? []
      : [`Someone also told its agent this, which it never heard: ${earlier.message.text}`]),
    `${task.partOf === null ? "Someone" : asker} looked it over and sent it back. What's left to do: ${workLeft(task)}`,
  ].join("\n\n");
};

/** What an agent new to a job already shared out is told of it, before how its parts stand. */
const takenOverBrief =
  "An agent before you started on this and shared parts of it out. Look at what it left before " +
  "you go on.";

/**
 * What a task's agent is asked to do. New work is its title as it was asked,
 * and any instructions with it, saying who asked when another critter's agent
 * queued it; work sent back tells the agent, which starts with no memory of
 * the earlier task, what that task was, what its agent said it did, and
 * what's left. Work that didn't finish may have stopped partway through a
 * change, so the agent looks first, and a message the earlier agent never
 * heard goes along.
 *
 * A task that only looks into something starts by saying so, since its
 * agent can't change anything, and asks for what it found to be filed as a
 * note, where the household reads it. An agent with neighbours whose agents
 * could help is told it can ask them.
 *
 * One whose critter manages others is told who they are and when to share
 * the work out, and one doing a part of somebody's job, whose. A job already
 * shared out says how its parts stand, for an agent that can't pick its
 * conversation up.
 */
export const promptFor = (task: QueuedTask, crib: PromptedCrib): string =>
  [
    ...(task.scout ? [lookingBrief] : []),
    workFor(task, crib),
    ...(task.partOf === null ? [] : [partBrief(task, crib)]),
    teamBrief(task, crib),
    ...(task.session !== null || partsOf(task.id, crib).length > 0
      ? [takenOverBrief, partsNews(task, crib)]
      : []),
    memoryBrief,
    ...(crib.critters.some(({ id, home }) => id !== task.critterId && home !== null)
      ? [askingBrief]
      : []),
  ]
    .filter((part) => part !== null)
    .join("\n\n");
