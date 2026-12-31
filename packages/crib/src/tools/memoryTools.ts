import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

import { memorySettings } from "@punktown/models";

import type { MemoryStore } from "../firestore/memoryStore";
import { memoryProblem, ownMemory } from "../memories/memories";
import { said } from "./said";

/** Whose memory the tools read and write, and where it's kept. */
export type MemoryToolsContext = {
  readonly cribId: string;
  readonly critterId: string;
  readonly uid: string;
  readonly memories: Pick<MemoryStore, "read" | "write">;
};

/**
 * The tools for a critter's memory. Each task starts a new agent, which
 * knows nothing the earlier ones learned, such as how the checkout builds
 * and tests or what they ruled out. So each agent reads what the critter
 * remembers as it starts, and keeps what a later task would want to know
 * as it ends. It's the critter's own, so it's kept in its head: unlike the
 * crib's other tools, these take it nowhere.
 *
 * A task can run for hours, and its person may change the memory meanwhile, so
 * an agent about to write over anything it hasn't read is shown that first.
 */
export const registerMemoryTools = (server: McpServer, context: MemoryToolsContext): void => {
  const { cribId, critterId, uid, memories } = context;
  // What this agent last read or wrote, which is all it can be writing afresh.
  let seen: string | null = null;

  const remembered = async (): Promise<string | null> => {
    seen = ownMemory(await memories.read(cribId, critterId), uid);

    return seen;
  };

  server.registerTool(
    "read_memory",
    {
      title: "Read what you remember",
      description:
        "Reads what you kept from your earlier tasks with write_memory, such as how this " +
        "checkout builds and tests, or what you tried and ruled out. Read it as a task starts.",
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true },
    },
    async () =>
      said(
        (await remembered()) ??
          "You don't remember anything yet: keep what a later task would want to know with " +
            "write_memory.",
      ),
  );

  server.registerTool(
    "write_memory",
    {
      title: "Keep something in mind for later tasks",
      description:
        "Keeps what a later task of yours would want to know, such as how this checkout builds " +
        "and tests, or what you tried and ruled out. The household can read it on your card. It " +
        "replaces all you remembered, so keep what still holds from read_memory and drop what " +
        "doesn't. Write it as a task ends, if you learned something worth keeping.",
      inputSchema: z.object({
        text: z
          .string()
          .describe(`All you remember, in up to ${memorySettings.textLength} characters`),
      }),
    },
    async ({ text }) => {
      const problem = memoryProblem(text);

      if (problem !== null) {
        return said(problem, true);
      }

      const before = seen;
      const now = await remembered();

      if (now !== null && now !== before) {
        return said(
          "Nothing's kept yet, since you remember something you haven't read in this task. " +
            `Call write_memory again with whatever still holds of it:\n\n${now}`,
        );
      }

      return memories.write(cribId, uid, critterId, text).then(
        () => {
          seen = text;
          return said("Kept it in mind.");
        },
        // The rules hold it to whoever's computer runs the critter, as they do who it is.
        () =>
          said(
            "It couldn't be kept: only the person running you can change what you remember, while " +
              "their terminal or desktop app is running you.",
            true,
          ),
      );
    },
  );
};
