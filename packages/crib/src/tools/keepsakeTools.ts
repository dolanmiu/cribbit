import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

import type { KeepsakeStore } from "../firestore";
import { keepsakePlace, keepsakeProblem } from "../keepsakes/keepsakes";
import type { CritterGoes } from "./pieceKeeping";
import { said } from "./said";

/** Who the keepsake tools act for, and where they keep what's left. */
export type KeepsakeToolsContext = CritterGoes & {
  readonly cribId: string;
  readonly critterId: string;
  readonly uid: string;
  readonly keepsakes: Pick<KeepsakeStore, "read" | "leave" | "taskInHand">;
  readonly newId: () => string;
};

/** How many keepsakes `list_keepsakes` gives, newest first, so a long-lived crib stays readable. */
const listedAtMost = 50;

/**
 * The tools that link the meadow back to what its work made: finished work
 * plants a flower in the garden, and a keepsake left during the task (a
 * saved file, a page, a record) is what its flower opens. Listing them lets
 * an agent find what earlier tasks made, wherever it was kept.
 */
export const registerKeepsakeTools = (server: McpServer, context: KeepsakeToolsContext): void => {
  const { cribId, critterId, uid, keepsakes } = context;

  server.registerTool(
    "leave_keepsake",
    {
      title: "Leave a keepsake of your work",
      description:
        "Leaves a keepsake in the household's town in PunkTown: something lasting you made while " +
        "working on your current task, such as a file you saved, a Notion page, a database " +
        "record or a pull request. The task's flower in the meadow's garden links to it, so " +
        "anyone in the town can find it. Give its web address (https://…) or the file's full path.",
      inputSchema: z.object({
        title: z.string().describe("What it is, in a line, such as 'Q3 roadmap in Notion'"),
        where: z.string().describe("Its web address, or the file's full path"),
      }),
    },
    async (input) => {
      const title = input.title.trim();
      const where = input.where.trim();
      const problem = keepsakeProblem(title, where);
      const place = keepsakePlace(where);

      if (problem !== null || place === null) {
        return said(problem ?? "Say where it is.", true);
      }

      const task = await keepsakes.taskInHand(cribId, critterId);

      if (task === null) {
        return said("Leave a keepsake while you're working on a task: none is in hand.", true);
      }

      await context.goTo?.({ yard: "out-tray" });
      await keepsakes.leave(cribId, uid, {
        id: context.newId(),
        taskId: task.id,
        critterId,
        title,
        place,
        where,
      });

      return said(`Left "${title}" with the task "${task.title}".`);
    },
  );

  server.registerTool(
    "list_keepsakes",
    {
      title: "List the town's keepsakes",
      description:
        "Lists what earlier tasks in the household's town in PunkTown left behind, newest first: " +
        "files, pages and records, with where each is kept. Use it to find work done before.",
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true },
    },
    async () => {
      const left = (await keepsakes.read(cribId)).slice(-listedAtMost).reverse();

      return said(
        left.length === 0
          ? "Nothing has been left in the town yet."
          : JSON.stringify(
              left.map((keepsake) => ({
                title: keepsake.title,
                where: keepsake.where,
                kept: keepsake.place === "web" ? "on the web" : "as a file",
                task_id: keepsake.taskId,
                critter_id: keepsake.critterId,
                left_at: new Date(keepsake.leftAtMs).toISOString(),
              })),
              null,
              2,
            ),
      );
    },
  );
};
