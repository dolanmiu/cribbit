import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

import { delegationSettings, limits } from "@punktown/models";

import {
  asleepNote,
  type DelegateToolsContext,
  fullProblem,
  isOver,
  jobInHand,
  nameOf,
  noJob,
  partCalled,
  partProblem,
} from "./delegating";
import { registerPartTools } from "./partTools";
import { said } from "./said";
import { askProblem, lastInQueue, takerProblem, taskAskFields } from "./taskAsk";

/**
 * The tools a manager's agent runs its team with: giving a critter that works
 * for it a part of the job in hand, and seeing to the parts as they go. Each
 * part is a task in that critter's queue like any other, with its report
 * going to the manager: once they're all in, its agent is woken to check
 * them (`waitsForParts`), so it never sits waiting.
 */
export const registerDelegateTools = (server: McpServer, context: DelegateToolsContext): void => {
  const { cribId, critterId, uid, household, tasks, newId, goTo } = context;

  server.registerTool(
    "delegate",
    {
      title: "Give a critter a part of your work",
      description:
        "Gives a critter that works for you a part of the task you're on, and walks over to do it. " +
        "Its own agent takes it up in turn, knowing nothing of your task but the title and " +
        "instructions you write, and what it says at the end comes to you rather than to people. " +
        "Share out work that's too big for one agent, or once you've worked out what a vague " +
        "request really needs; do smaller things yourself. Give parts that don't need each other " +
        "at once, and name what a part needs first in `after`. When you've shared out all you " +
        "can, end your turn: you're woken with every critter's report once they're all in.",
      inputSchema: z.object({
        critter_id: z.string().describe("Which critter that works for you, from list_critters"),
        title: z.string().describe(`The part in a line, in up to ${limits.title} characters`),
        instructions: z
          .string()
          .describe(
            "Everything its agent needs to do it alone: what it's for, what you know already, " +
              "where to look, what to leave alone, and how you'll both know it's done. Up to " +
              `${delegationSettings.instructionsLength} characters`,
          ),
        ...taskAskFields,
      }),
    },
    async ({ critter_id, instructions, ...ask }) => {
      const words = instructions.trim();
      const read = await household.read(cribId);
      const job = jobInHand(read, critterId);

      if (job === null) {
        return said(noJob, true);
      }

      // What only looks into something can't be handed on to someone who'd change things.
      const scout = job.scout || (ask.scout ?? false);
      const after = [...new Set(ask.after ?? [])];
      const cannot =
        askProblem({ ...ask, scout }) ??
        (words.length === 0 || words.length > delegationSettings.instructionsLength
          ? `Say what its agent needs to know in 1 to ${delegationSettings.instructionsLength} characters.`
          : null) ??
        partProblem(job, critter_id, read) ??
        takerProblem(read, critter_id, after);

      if (cannot !== null) {
        return said(cannot, true);
      }

      const id = newId();

      await goTo?.({ critterId: critter_id });
      await tasks.queue(cribId, {
        id,
        critterId: critter_id,
        title: ask.title.trim(),
        instructions: words,
        order: lastInQueue(read, critter_id),
        createdBy: uid,
        queuedBy: critterId,
        partOf: job.id,
        after,
        agent: ask.agent,
        scout,
        pullRequest: ask.pull_request ?? false,
      });

      return said(
        `${nameOf(read, critter_id)} has it, as task_id ${id}.${asleepNote(read, critter_id)}`,
      );
    },
  );

  registerPartTools(server, context);

  server.registerTool(
    "send_back",
    {
      title: "Send a part back",
      description:
        "Sends back a part you gave out that has come in, done or not, for the same critter to put " +
        "right next. Its agent carries on from what it did, so say what's wrong or missing and " +
        "how you'll know it's right, not the whole part again. Then end your turn, to be woken " +
        "when it's in.",
      inputSchema: z.object({
        task_id: z.string().describe("The part, by the task_id you were given"),
        title: z
          .string()
          .describe(`What's left to do in a line, in up to ${limits.title} characters`),
        instructions: z
          .string()
          .optional()
          .describe(
            `Anything more its agent needs to know, in up to ${delegationSettings.instructionsLength} characters`,
          ),
      }),
    },
    async ({ task_id, title, instructions = "" }) => {
      const called = await partCalled(context, task_id);

      if (typeof called === "string") {
        return said(called, true);
      }

      const { read, job, part } = called;
      const again = read.tasks.find(({ followUpOf }) => followUpOf === part.id);
      const words = instructions.trim();
      const cannot =
        askProblem({ title }) ??
        (words.length > delegationSettings.instructionsLength
          ? `Keep it to ${delegationSettings.instructionsLength} characters.`
          : null) ??
        (again !== undefined
          ? `That part has been sent back already: it's task_id ${again.id} now.`
          : !isOver(part)
            ? "It isn't in yet. Tell its agent something with tell_part, or stop it with stop_part."
            : null) ??
        // One from an earlier go at this job joins this one, so its critter must still work for this one.
        (part.partOf === job.id
          ? fullProblem(job, read)
          : partProblem(job, part.critterId ?? "", read));

      if (cannot !== null) {
        return said(cannot, true);
      }

      const theirs = read.tasks.filter(
        (task) => task.critterId === part.critterId && task.state === "queued",
      );
      const id = newId();

      await goTo?.({ critterId: part.critterId ?? "" });

      const sent = await tasks.review(cribId, part.id, {
        verdict: "returned",
        uid,
        followUp: {
          id,
          title: title.trim(),
          // It goes ahead of all that waits, while the work is still in mind.
          order:
            theirs.length === 0
              ? lastInQueue(read, part.critterId ?? "")
              : Math.min(...theirs.map(({ order }) => order)) - 1,
          partOf: job.id,
          ...(words === "" ? {} : { instructions: words }),
        },
      });

      return sent
        ? said(
            `${nameOf(read, part.critterId)} has it back, as task_id ${id}.${asleepNote(read, part.critterId ?? "")}`,
          )
        : said("Someone has looked that part over already, so it stands as it is.", true);
    },
  );
};
