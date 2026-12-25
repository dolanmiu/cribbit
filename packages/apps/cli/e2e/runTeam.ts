import type { McpServer } from "@agentclientprotocol/sdk";

import { useCribTools } from "./cribTool.ts";

/** How an agent offered a job, or a critter to do one, is asked for its answer. */
const aboutHiring = /Reply with your answer alone, as JSON: \{"agree"/;

/** How a critter that works for this one is listed in its task. */
const teamMate = /\(critter_id ([^)]+)\)/g;

/** How a part that has come in is listed as its manager is woken. */
const partIn = /“([^”]+)”, which .+? has \(task_id ([^)]+)\): done/g;

/** What the first of the team is asked for, and sent back to do again. */
const parts = ["Read the gas meter", "Find the council tax bill"] as const;
const again = "Read all eight digits of the meter";

/**
 * What an agent in a team does with `prompt`, as a manager or one of its
 * team, or `null` when it isn't about either:
 *
 * - Asked whether it wants a job, or somebody for one, it does.
 * - **"Sort the bills out"**, given to a manager, is shared out among its
 *   team, a part each, and the turn ends.
 * - Woken with its parts in, it sends the first back once, then finishes.
 * - A part is done as soon as it's read, unless it's to keep watch.
 */
export const workInTeam = async (
  prompt: string,
  servers: readonly McpServer[],
): Promise<string | null> => {
  if (aboutHiring.test(prompt)) {
    return '{"agree": true, "why": "I\'d like that."}';
  }

  if (prompt.includes("How the parts of the job you shared out stand")) {
    const came = [...prompt.matchAll(partIn)].map(([, title, id]) => ({ title, id }));
    const short = came.find(({ title }) => title === parts[0]);

    return short === undefined
      ? `The bills are sorted: ${came.map(({ title }) => title).join(", ")}.`
      : (
          await useCribTools(servers, [
            { name: "send_back", arguments: { task_id: short.id, title: again } },
          ])
        ).join(" ");
  }

  if (prompt.includes(again) || parts.some((part) => prompt.includes(`for you: ${part}`))) {
    return "Did my part.";
  }

  if (!prompt.includes("Sort the bills out") || !prompt.includes("You manage other critters")) {
    return null;
  }

  const said = await useCribTools(
    servers,
    [...prompt.matchAll(teamMate)].map(([, critterId], index) => ({
      name: "delegate",
      arguments: {
        critter_id: critterId,
        title: prompt.includes("slowly") ? `Keep watch ${index}` : parts[index % parts.length],
        instructions: "It's for the bills. Say what you found.",
      },
    })),
  );

  return said.join(" ");
};
