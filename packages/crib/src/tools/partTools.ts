import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

import { limits } from "@punktown/models";

import { type DelegateToolsContext, isOver, isUnderWay, nameOf, partCalled } from "./delegating";
import { said } from "./said";

/** The most a manager's agent says at once, leaving room to say who it's from. */
const longestWord = limits.message - 100;

/** The tools a manager's agent steers a part with while its critter has it. */
export const registerPartTools = (server: McpServer, context: DelegateToolsContext): void => {
  const { cribId, critterId, uid, tasks, goTo } = context;

  server.registerTool(
    "tell_part",
    {
      title: "Tell a critter something about its part",
      description:
        "Tells the agent at work on a part you gave out something it needs to know now, such as " +
        "what another part turned up. It hears it as it works, and carries on. Don't use it to " +
        "ask how it's going: you hear when it's in.",
      inputSchema: z.object({
        task_id: z.string().describe("The part, by the task_id you were given"),
        message: z.string().describe(`What to tell it, in up to ${longestWord} characters`),
      }),
    },
    async ({ task_id, message }) => {
      const words = message.trim();

      if (words.length === 0 || words.length > longestWord) {
        return said(`Say it in 1 to ${longestWord} characters.`, true);
      }

      const called = await partCalled(context, task_id);

      if (typeof called === "string") {
        return said(called, true);
      }

      const { read, part } = called;
      const name = nameOf(read, part.critterId);

      if (!isUnderWay(part) && !(part.state === "queued" && part.session !== null)) {
        return said(
          isOver(part)
            ? "That part is in already: send it back with send_back if there's more to do."
            : `${name} hasn't started on it. Stop it with stop_part, and give it out again as it should be.`,
          true,
        );
      }

      await goTo?.({ critterId: part.critterId ?? "" });

      const told = await tasks.tell(cribId, part.id, {
        text: `${nameOf(read, critterId).slice(0, 80)}, who you work for: ${words}`,
        uid,
      });

      return told
        ? said(`${name} has been told.`)
        : said(`${name} hasn't heard the last thing it was told yet: try again in a while.`, true);
    },
  );

  server.registerTool(
    "stop_part",
    {
      title: "Stop a part",
      description:
        "Stops a part you gave out that isn't needed any more, or takes it back if its critter " +
        "hasn't started on it. What it has done so far stays as it is.",
      inputSchema: z.object({
        task_id: z.string().describe("The part, by the task_id you were given"),
      }),
    },
    async ({ task_id }) => {
      const called = await partCalled(context, task_id);

      if (typeof called === "string") {
        return said(called, true);
      }

      const { read, part } = called;
      const name = nameOf(read, part.critterId);

      if (isOver(part)) {
        return said("That part is in already, so there's nothing to stop.", true);
      }

      if (part.state === "queued" && part.session === null) {
        await tasks.withdraw(cribId, part.id);

        return said(`Taken back from ${name}, which hadn't started on it.`);
      }

      await tasks.askToStop(cribId, part.id, uid);

      return said(`${name} has been asked to stop.`);
    },
  );
};
