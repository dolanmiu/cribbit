import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

import { hookMinutes, limits } from "@punktown/models";

import type { ToolErrands } from "../agents/errands";
import type { FurnishingsStore, NewHook, StandingPiece } from "../firestore";
import { furnitureSpecs } from "../furniture/catalogue";
import { hookValueProblem } from "../furniture/hooks";
import { type AskToolsContext, registerAskTools } from "./askTools";
import type { BoardToolsContext } from "./boardAccess";
import { registerBoardCopyTools } from "./boardCopyTools";
import { registerBoardTools } from "./boardTools";
import { registerDelegateTools } from "./delegateTools";
import type { DelegateToolsContext } from "./delegating";
import { type KeepsakeToolsContext, registerKeepsakeTools } from "./keepsakeTools";
import { type MemoryToolsContext, registerMemoryTools } from "./memoryTools";
import { type NoteToolsContext, registerNoteTools } from "./noteTools";
import { said } from "./said";
import { registerTaskTools, type TaskToolsContext } from "./taskTools";
import { registerTeamTools, type TeamToolsContext } from "./teamTools";
import { registerViewTools, type ViewToolsContext } from "./viewTools";
import { registerWhiteboardTools } from "./whiteboardTools";
import { withErrands } from "./withErrands";

/** Who the tools act for, and where they read and write the crib. */
export type CribToolsContext = Omit<
  KeepsakeToolsContext &
    BoardToolsContext &
    NoteToolsContext &
    MemoryToolsContext &
    TaskToolsContext &
    TeamToolsContext &
    DelegateToolsContext,
  "goTo"
> & {
  /** The critter whose agent is using them, which looks its hooks up again. */
  readonly critterId: string;
  /** Whoever the terminal is signed in as, who the writes are made as. */
  readonly uid: string;
  readonly store: Pick<FurnishingsStore, "read" | "setHook">;
  /**
   * The errands of the critter whose agent uses them, which has it walk to
   * where each is used first. Left out for an agent with no critter at work,
   * as when someone gives their own the crib's tools with `punktown mcp`.
   */
  readonly errands?: ToolErrands;
  /** What critters ask each other, which only one with `errands` to walk it over can add to. */
  readonly consults?: AskToolsContext["consults"];
  readonly views?: ViewToolsContext["views"];
  /** Reads the plugins from this computer, which only a critter's runner can, to build views with. */
  readonly readSources?: ViewToolsContext["readSources"];
};

/** What an agent sends to show something on a hook. */
type HookInput = {
  readonly furniture_id: string;
  readonly hook: string;
  readonly value: string | number;
  readonly wiring: string;
  readonly every_minutes?: number;
};

/**
 * The hook `input` asks for on one of `furniture`, or why it can't be shown,
 * in a sentence the agent can act on.
 */
export const hookFrom = (
  input: HookInput,
  furniture: readonly StandingPiece[],
  critterId: string,
): NewHook | string => {
  const piece = furniture.find(({ id }) => id === input.furniture_id);

  if (piece === undefined) {
    return `There's no piece ${input.furniture_id} in the town: list_furniture lists them.`;
  }

  const { name, hooks } = furnitureSpecs[piece.kind];
  const spec = hooks.find(({ key }) => key === input.hook);

  if (spec === undefined) {
    const keys = hooks.map(({ key }) => key);

    return keys.length === 0
      ? `The ${name} has no hooks.`
      : `The ${name}'s hooks are ${keys.join(", ")}.`;
  }

  const value = String(input.value).trim();
  const wiring = input.wiring.trim();
  const everyMinutes = input.every_minutes ?? 0;

  if (wiring.length === 0 || wiring.length > limits.wiring) {
    return `Say how you wired it up, in up to ${limits.wiring} characters.`;
  }

  if (everyMinutes !== 0 && (everyMinutes < hookMinutes.least || everyMinutes > hookMinutes.most)) {
    return `every_minutes is 0, or from ${hookMinutes.least} to ${hookMinutes.most}.`;
  }

  return (
    hookValueProblem(spec.kind, value) ?? {
      furnitureId: piece.id,
      hook: spec.key,
      value,
      wiring,
      everyMinutes,
      critterId,
    }
  );
};

/**
 * The crib's tools for an agent, as an MCP server: what furniture stands in
 * the crib and what its hooks can show, a way to show something on one, and
 * keepsakes of its work (`registerKeepsakeTools`).
 * The agent finds the value itself with whatever else it has (a calendar, an
 * inbox, a build), so any integration the person has given their agent can
 * feed the meadow. Each is used by the critter itself, where it stands in
 * the crib (`withErrands`).
 */
export const createCribTools = ({
  errands,
  consults,
  views,
  readSources,
  ...given
}: CribToolsContext): McpServer => {
  const context = { ...given, goTo: errands?.goTo };
  const { cribId, critterId, uid, store } = context;
  const server = new McpServer({ name: "punktown", version: "1.0.0" });

  if (errands !== undefined) {
    withErrands(server, errands);
  }

  server.registerTool(
    "list_furniture",
    {
      title: "List the town's furniture",
      description:
        "Lists the furniture in the household's town in PunkTown, with each piece's hooks: things it can " +
        "show from the world outside the town, such as a calendar's events for today. Each hook " +
        "says what kind of value it takes and where it might come from, what it shows now, and " +
        "how it was wired up. A piece that keeps something says what: a kanban board keeps cards " +
        "you read with read_board, a filing cabinet notes you list with list_notes, and a " +
        "whiteboard diagrams you read with read_whiteboard. Call it before set_hook to find the " +
        "piece's id.",
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true },
    },
    async () => {
      const { furniture, hooks } = await store.read(cribId);
      const listed = furniture.map((piece) => ({
        id: piece.id,
        name: furnitureSpecs[piece.kind].name,
        keeps: furnitureSpecs[piece.kind].keeps ?? null,
        hooks: furnitureSpecs[piece.kind].hooks.map((spec) => {
          const wired = hooks.find(
            ({ furnitureId, hook }) => furnitureId === piece.id && hook === spec.key,
          );

          return {
            hook: spec.key,
            shows: spec.label,
            kind: spec.kind,
            hint: spec.hint,
            value: wired?.value ?? null,
            wiring: wired?.wiring ?? null,
            every_minutes: wired?.everyMinutes ?? null,
          };
        }),
      }));

      return said(
        listed.length === 0
          ? "Nothing stands in the town yet: the household buys furniture in the meadow, in Buy mode."
          : JSON.stringify(listed, null, 2),
      );
    },
  );

  server.registerTool(
    "set_hook",
    {
      title: "Show something on a piece of furniture",
      description:
        "Shows a value on one of a piece's hooks in the household's town in PunkTown, such as today's " +
        "events on the calendar, and records how you wired it up so anyone can see where it " +
        "comes from and it can be looked up again. Find the value with your other tools first. " +
        "A text hook takes a short line, a count hook a whole number, and a level hook a whole " +
        `number from 0 to 100. every_minutes is how often to look it up again: 0 for only when ` +
        `asked, or ${hookMinutes.least} to ${hookMinutes.most}.`,
      inputSchema: z.object({
        furniture_id: z.string().describe("The piece's id, from list_furniture"),
        hook: z.string().describe("Which of the piece's hooks, such as today"),
        value: z.union([z.string(), z.number()]).describe("What it should show now"),
        wiring: z
          .string()
          .describe("How you wired it up, so it can be looked up again the same way"),
        every_minutes: z.number().int().optional().describe("How often to look it up again"),
      }),
    },
    async (input) => {
      const { furniture } = await store.read(cribId);
      const hook = hookFrom(input, furniture, critterId);

      if (typeof hook === "string") {
        return said(hook, true);
      }

      await context.goTo?.({ furnitureId: hook.furnitureId });
      await store.setHook(cribId, uid, hook);

      const piece = furniture.find(({ id }) => id === hook.furnitureId);

      return said(
        `The ${piece === undefined ? "piece" : furnitureSpecs[piece.kind].name} now shows ${hook.value}.`,
      );
    },
  );

  registerKeepsakeTools(server, context);
  registerBoardTools(server, context);
  registerBoardCopyTools(server, context);
  registerNoteTools(server, context);
  registerMemoryTools(server, context);
  registerWhiteboardTools(server, context);
  registerTaskTools(server, context);
  registerTeamTools(server, context);

  if (views !== undefined && readSources !== undefined) {
    registerViewTools(server, { ...context, views, readSources });
  }

  // Only a critter at work has work of its own to share out.
  if (errands !== undefined) {
    registerDelegateTools(server, { ...given, goTo: errands.goTo });
  }

  if (errands !== undefined && consults !== undefined) {
    registerAskTools(server, { ...given, goTo: errands.goTo, consults });
  }

  return server;
};
