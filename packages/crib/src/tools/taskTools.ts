import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

import { limits, mostWaitedFor } from "@cribbit/models";

import { knownAgents } from "../agents/knownAgents";
import { isDescribed } from "../briefs/briefs";
import type { TaskWrites } from "../firestore";
import type { Household, HouseholdCritter, HouseholdStore } from "../firestore/householdStore";
import { managersOf, type StoredHire, teamOf } from "../hires/hires";
import { cutTo } from "../runner/reviews";
import { isLive } from "../runner/runnerDuties";
import type { CritterGoes } from "./pieceKeeping";
import { said } from "./said";

/** Who the task tools act for, and where they read the household and queue its work. */
export type TaskToolsContext = CritterGoes & {
  readonly cribId: string;
  /** The critter whose agent is using them, named on every task it queues. */
  readonly critterId: string;
  /** Whoever runs that critter, who queues the work. */
  readonly uid: string;
  readonly household: Pick<HouseholdStore, "read">;
  readonly tasks: Pick<TaskWrites, "queue">;
  readonly newId: () => string;
};

/**
 * How far an agent may go in sharing work out. Each agent queues only so
 * many tasks, and stops adding to a queue already long, so an agent that
 * gets carried away, or two that keep handing work back and forth, can't
 * bury the household's critters in it.
 */
export const sharingLimits = {
  /** The most tasks one agent queues, across everything it does with one set of tools. */
  queuedByOneAgent: 10,
  /** How many tasks may wait for a critter before agents stop adding to its queue. */
  waitingAtMost: 20,
} as const;

/** The agents a task may ask for, by name, as an agent names them. */
const agentIds = knownAgents.map(({ id }) => id).join(", ");

/** How much of what a critter is there for an agent reads, choosing who to ask or give work. */
const aboutLength = 300;

/**
 * What `critterId` is there for, in the words of whoever runs it, or `null`
 * if they haven't said. One written by anyone else isn't what it goes by.
 */
const aboutOf = (
  { briefs }: Household,
  critterId: string,
  runBy: string | undefined,
): string | null => {
  const brief = briefs.find((each) => each.critterId === critterId) ?? null;

  return isDescribed(brief) && (runBy === undefined || runBy === brief.writtenBy)
    ? cutTo(brief.prompt.trim(), aboutLength)
    : null;
};

/** Critters at one end of some hires, and what each job is, as an agent reads them. */
const jobsWith = (hires: readonly StoredHire[], other: "manager" | "hired") =>
  hires.map((hire) => ({ critter_id: hire[other], job: hire.job }));

/** How a critter stands for work, as an agent reads it. */
const critterLine = (
  household: Household,
  critter: HouseholdCritter,
  own: string,
  nowMs: number,
) => {
  const holder = household.holders.get(critter.id);
  const runner = household.runners.find(({ id }) => id === holder);
  const mine = household.tasks
    .filter((task) => task.critterId === critter.id)
    .sort((a, b) => a.order - b.order);

  return {
    critter_id: critter.id,
    name: critter.name,
    you: critter.id === own,
    about: aboutOf(household, critter.id, runner?.uid),
    works_for: jobsWith(managersOf(household.hires, critter.id), "manager"),
    manages: jobsWith(teamOf(household.hires, critter.id), "hired"),
    takes_tasks: critter.home !== null,
    run_by: runner !== undefined && isLive(runner, nowMs) ? runner.displayName : null,
    status: critter.status,
    working_on: mine.find(({ state }) => state === "active" || state === "blocked")?.title ?? null,
    waiting: mine.filter(({ state }) => state === "queued").map(({ title }) => title),
  };
};

/**
 * The tools for sharing work out among the household's critters. An agent
 * can see who is in the household and what each has on, and give one a
 * task, which joins the back of its queue like any other: the critter's own
 * runner takes it up in turn, wherever the critter runs. The agent suggests
 * the work; the queue, the leases and the rules still decide what runs.
 */
export const registerTaskTools = (server: McpServer, context: TaskToolsContext): void => {
  const { cribId, critterId, uid, household, tasks, newId, goTo } = context;
  let queued = 0;

  server.registerTool(
    "list_critters",
    {
      title: "List the household's critters",
      description:
        "Lists the critters in the household's Cribbit crib, each the agent of one checkout: its " +
        "id, its name (usually its checkout's folder), what it's there for if anyone has said, " +
        "who it works for and manages, whether it takes tasks, whose computer " +
        "runs it now (null when nobody's does, so its tasks wait), its status, what it's " +
        "working on, and the tasks waiting in its queue. `you` marks your own critter.",
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true },
    },
    async () => {
      const read = await household.read(cribId);
      const nowMs = Date.now();

      return said(
        JSON.stringify(
          read.critters.map((critter) => critterLine(read, critter, critterId, nowMs)),
          null,
          2,
        ),
      );
    },
  );

  server.registerTool(
    "queue_task",
    {
      title: "Give a critter a task",
      description:
        "Gives one of the household's critters a task, at the back of its queue. Its own agent " +
        "takes it up in turn, in its own checkout, starting with no memory of this conversation, " +
        "so the title must say everything needed in one line. Put longer instructions in a note " +
        "with write_note and name the note in the title. Share work out only when the person " +
        "asked you to, or it plainly belongs in another critter's checkout. The household " +
        "sees every task you queue, marked as yours, and can take it back before it starts. " +
        "When a step needs another's work first, such as a migration before the API that uses " +
        "it, name that work's task_id in `after`, and the step waits until it's done. A task " +
        "that suits a cheaper, faster or stronger agent than the critter's own can name one in " +
        "`agent`. A question to look into rather than a change, such as why the build is slow, " +
        "is a `scout` task: its agent changes nothing, and files what it found as a note. " +
        "Work someone wants to look over before it lands can ask for a `pull_request`: it's " +
        "done on a branch of its own, pushed, and opened as a pull request once it's done.",
      inputSchema: z.object({
        critter_id: z.string().describe("Which critter, from list_critters"),
        title: z
          .string()
          .describe(`The task, as its agent will read it, in up to ${limits.title} characters`),
        after: z
          .array(z.string())
          .optional()
          .describe(
            `Up to ${mostWaitedFor} tasks it waits for, by the task_id queue_task gave back: ` +
              "it isn't started until each is done, whichever critter does it",
          ),
        agent: z
          .string()
          .optional()
          .describe(
            `The agent that does it, one of ${agentIds}; left out, the critter's own agent does`,
          ),
        scout: z
          .boolean()
          .optional()
          .describe("True for a question to look into, which its agent answers changing nothing"),
        pull_request: z
          .boolean()
          .optional()
          .describe("True to have the work pushed and opened as a pull request once it's done"),
      }),
    },
    async ({ critter_id, title, after = [], agent, scout = false, pull_request = false }) => {
      const words = title.trim();

      if (words.length === 0 || words.length > limits.title) {
        return said(`Say what to do in 1 to ${limits.title} characters.`, true);
      }

      if (queued >= sharingLimits.queuedByOneAgent) {
        return said(
          `You've queued ${sharingLimits.queuedByOneAgent} tasks already: ask the person before sharing out more.`,
          true,
        );
      }

      if (agent !== undefined && !knownAgents.some(({ id }) => id === agent)) {
        return said(`There's no agent called "${agent}". Name one of ${agentIds}.`, true);
      }

      if (scout && pull_request) {
        return said("A scout task changes nothing, so it has no pull request to open.", true);
      }

      const waitsFor = [...new Set(after)];

      if (waitsFor.length > mostWaitedFor) {
        return said(`A task waits for at most ${mostWaitedFor} others.`, true);
      }

      const read = await household.read(cribId);
      const unknown = waitsFor.find((id) => !read.tasks.some((task) => task.id === id));

      if (unknown !== undefined) {
        return said(
          `No task has the id ${unknown}: name tasks by the task_id you were given.`,
          true,
        );
      }

      const critter = read.critters.find(({ id }) => id === critter_id);

      if (critter === undefined) {
        return said(`No critter has the id ${critter_id}: list_critters lists them.`, true);
      }

      if (critter.home === null) {
        return said(`${critter.name} has no agent, so nobody would take the task up.`, true);
      }

      const theirs = read.tasks.filter((task) => task.critterId === critter.id);

      if (theirs.filter(({ state }) => state === "queued").length >= sharingLimits.waitingAtMost) {
        return said(
          `${critter.name} already has ${sharingLimits.waitingAtMost} tasks waiting: let it catch up first.`,
          true,
        );
      }

      const id = newId();

      // It pins the task's card up on the board in the yard, where its critter will take it down.
      await goTo?.({ yard: "task-board" });
      await tasks.queue(cribId, {
        id,
        critterId: critter.id,
        title: words,
        order: Math.max(-1, ...theirs.map(({ order }) => order)) + 1,
        createdBy: uid,
        queuedBy: critterId,
        after: waitsFor,
        agent,
        scout,
        pullRequest: pull_request,
      });
      queued += 1;

      return said(JSON.stringify({ task_id: id, critter_id: critter.id }));
    },
  );
};
