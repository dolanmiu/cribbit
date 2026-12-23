import type { McpServer } from "@modelcontextprotocol/server";

import type { ToolErrands } from "../agents/errands";

/** Any tool's reply, as far as telling whether it worked needs it. */
type Reply = {
  readonly isError?: boolean;
  readonly content?: readonly { readonly type: string; readonly text?: string }[];
};

/** A tool as `registerTool` is given it, whatever it takes. */
type RegisterTool = (
  name: string,
  config: { readonly title?: string },
  run: (...given: unknown[]) => Promise<Reply>,
) => unknown;

/** Why a tool didn't work, in the words its reply gave the agent, or `null` when it did. */
export const problemIn = ({ isError = false, content = [] }: Reply): string | null => {
  if (!isError) {
    return null;
  }

  const words = content.find(({ type, text }) => type === "text" && text !== undefined)?.text;

  return words === undefined || words.trim() === "" ? "It didn't work." : words;
};

/**
 * Has every tool registered on `server` from here on done by the critter
 * itself, one at a time, through its `errands`. It's done once, here, so no
 * tool added later can slip past the critter by forgetting to.
 */
export const withErrands = (server: McpServer, errands: ToolErrands): void => {
  const register = server.registerTool.bind(server) as unknown as RegisterTool;
  const registerDone: RegisterTool = (name, config, run) =>
    register(name, config, (...given) => {
      // Every tool is called with its context last, whether or not it takes anything.
      const context = given.at(-1) as { readonly mcpReq: { readonly signal: AbortSignal } };

      return errands.run(
        config.title ?? name,
        context.mcpReq.signal,
        () => run(...given),
        problemIn,
      );
    });

  server.registerTool = registerDone as unknown as McpServer["registerTool"];
};
