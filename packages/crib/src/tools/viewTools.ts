import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

import { type PluginPiece, pluginPieces, viewSettings } from "@punktown/models";

import type { StandingPiece } from "../firestore";
import type { FurnishingsStore } from "../firestore/furnitureStore";
import type { ViewStore } from "../firestore/viewStore";
import { furnitureSpecs } from "../furniture/catalogue";
import { inWords, type SourceAnswers } from "../views/readView";
import type { ReadSources } from "../views/sourceTrouble";
import type { StoredView } from "../views/storedView";
import { takeReading } from "../views/takeReading";
import { viewGuide } from "../views/viewGuide";
import { type ViewSpec, viewSpec } from "../views/viewSpec";
import type { CritterGoes } from "./pieceKeeping";
import { said } from "./said";

/** Whose computer builds views, and what it reads and writes them with. */
export type ViewToolsContext = CritterGoes & {
  readonly cribId: string;
  readonly critterId: string;
  readonly uid: string;
  readonly store: Pick<FurnishingsStore, "read" | "setHook">;
  readonly views: Pick<ViewStore, "watch" | "readReading" | "show">;
  /** Reads a view's sources from this computer, as they'll be read from now on. */
  readonly readSources: ReadSources;
};

/** How much of what a service answered an agent is shown when its recipe can't read it. */
const answerShown = 2000;

const answersInWords = (answers: SourceAnswers | undefined): string => {
  const shown = Object.entries(answers ?? {}).map(([name, answer]) => {
    const text = JSON.stringify(answer) ?? "nothing";

    return `${name} answered:\n${text.length > answerShown ? `${text.slice(0, answerShown)}…` : text}`;
  });

  return shown.length === 0 ? "" : `\n\n${shown.join("\n\n")}`;
};

const takesViews = ({ kind }: StandingPiece): boolean => {
  return pluginPieces.includes(kind as PluginPiece);
};

const pieceId = z.string().describe("The piece's id, from list_furniture");

/** A view's recipe once it's checked, or why it isn't one. */
const recipeFrom = (
  view: Readonly<Record<string, unknown>>,
  piece: StandingPiece,
): ViewSpec | string => {
  const { success, data, error } = viewSpec.safeParse(view);

  if (!success) {
    return `That isn't a view yet. ${inWords(error)}. view_guide says how one is written.`;
  }

  if (JSON.stringify(data).length > viewSettings.recipeLength) {
    return `Keep its recipe to ${viewSettings.recipeLength} characters.`;
  }

  const { name, hooks } = furnitureSpecs[piece.kind];

  return data.glance === undefined || hooks.some(({ key }) => key === data.glance?.hook)
    ? data
    : `The ${name.toLowerCase()} has no hook called ${data.glance.hook} to show a glance on.`;
};

/**
 * The tools for showing what a plugin holds on a piece of furniture. The
 * agent builds a view once, as a recipe rather than as a page, and it's read
 * for real before it's kept, so the agent finds its mistakes while it's still
 * there to put them right.
 */
export const registerViewTools = (server: McpServer, context: ViewToolsContext): void => {
  const { cribId, critterId, uid, store, views, readSources, goTo } = context;

  const pieceFor = async (id: string): Promise<StandingPiece | string> => {
    const { furniture } = await store.read(cribId);
    const piece = furniture.find((each) => each.id === id);

    if (piece === undefined) {
      return `There's no piece ${id} in the town: list_furniture lists them.`;
    }

    return takesViews(piece)
      ? piece
      : `The ${furnitureSpecs[piece.kind].name.toLowerCase()} can't show a view. These can: ${pluginPieces.join(", ")}.`;
  };

  /** The view on a piece as it now stands, heard once. */
  const viewOn = (furnitureId: string): Promise<StoredView | null> => {
    let stop: (() => void) | null = null;

    return new Promise<StoredView | null>((resolve, reject) => {
      stop = views.watch(
        cribId,
        (all) => resolve(all.find((each) => each.furnitureId === furnitureId) ?? null),
        reject,
      );
    }).finally(() => stop?.());
  };

  server.registerTool(
    "view_guide",
    {
      title: "Read how to build a view",
      description:
        "Says how to build a view: what a plugin holds (a calendar, a board, sales, messages, train " +
        "times) shown on a piece of furniture and kept current with no agent. Read it before " +
        "show_view.",
      inputSchema: z.object({ furniture_id: pieceId }),
      annotations: { readOnlyHint: true },
    },
    async ({ furniture_id }) => {
      const piece = await pieceFor(furniture_id);

      return typeof piece === "string" ? said(piece, true) : said(viewGuide(piece.kind));
    },
  );

  server.registerTool(
    "read_view",
    {
      title: "Look at a view as it's built",
      description:
        "Gives a piece's view: what it was asked to show, its recipe, and what went wrong if it " +
        "couldn't be read. Read it before you mend a view or build it again.",
      inputSchema: z.object({ furniture_id: pieceId }),
      annotations: { readOnlyHint: true },
    },
    async ({ furniture_id }) => {
      const piece = await pieceFor(furniture_id);

      if (typeof piece === "string") {
        return said(piece, true);
      }

      await goTo?.({ furnitureId: piece.id });

      const [view, reading] = await Promise.all([
        viewOn(piece.id),
        views.readReading(cribId, piece.id),
      ]);

      return view === null
        ? said("It has no view yet: view_guide says how to build one.")
        : said(
            [
              `Asked to show: ${view.asked}`,
              reading?.problem ? `What went wrong: ${reading.problem}` : "It reads well.",
              `Its recipe:\n${view.recipe}`,
            ].join("\n\n"),
          );
    },
  );

  server.registerTool(
    "show_view",
    {
      title: "Show a view on a piece of furniture",
      description:
        "Shows what a plugin holds on a piece of furniture, for everyone in the town, in place of " +
        "any view it had. Give a recipe as view_guide describes: it's read for real first, and " +
        "nothing changes if it can't be. From then on it's kept current with no agent.",
      inputSchema: z.object({
        furniture_id: pieceId,
        asked: z
          .string()
          .describe("What you were asked to show, in the household's words, to build it again by"),
        view: z.record(z.string(), z.unknown()).describe("The recipe, as view_guide describes"),
      }),
    },
    async ({ furniture_id, asked, view }) => {
      const piece = await pieceFor(furniture_id);
      const spec = typeof piece === "string" ? piece : recipeFrom(view, piece);

      if (typeof piece === "string" || typeof spec === "string") {
        return said(String(spec), true);
      }

      await goTo?.({ furnitureId: piece.id });

      const taken = await takeReading(spec, readSources);

      if (taken.kind === "trouble") {
        return said(`It can't be read yet. ${taken.problem}${answersInWords(taken.answers)}`, true);
      }

      const built = {
        furnitureId: piece.id,
        recipe: JSON.stringify(spec),
        asked: asked.trim().slice(0, viewSettings.askedLength),
        critterId,
      };

      try {
        await views.show(cribId, uid, built, taken.blocks);
      } catch {
        // The rules hold a view to whoever runs the critter, since its computer reads it.
        return said(
          "It couldn't be kept: only the person running you can have you build a view, while " +
            "their terminal or desktop app is running you.",
          true,
        );
      }

      if (spec.glance !== undefined && taken.glance !== null) {
        await store.setHook(cribId, uid, {
          furnitureId: piece.id,
          hook: spec.glance.hook,
          value: taken.glance,
          wiring: `Read from its view, ${spec.title}`,
          everyMinutes: 0,
          critterId,
        });
      }

      const glance = taken.glance === null ? "" : ` At a glance it says "${taken.glance}".`;

      return said(
        `The ${furnitureSpecs[piece.kind].name.toLowerCase()} now shows ${spec.title}: ${taken.holds}.${glance} ` +
          `It's read again every ${spec.everyMinutes} minutes. If a block holds less than you saw, mend it and show it again.`,
      );
    },
  );
};
