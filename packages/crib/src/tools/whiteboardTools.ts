import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

import { sheetSettings } from "@punktown/models";

import { diagramProblem } from "../furniture/diagrams";
import { type Sheet, sheetsIn } from "../furniture/sheets";
import type { NoteToolsContext } from "./noteTools";
import { pieceKeeping, piecesKeeping, wentTo } from "./pieceKeeping";
import { said } from "./said";

const furnitureId = z
  .string()
  .optional()
  .describe("The whiteboard's id, if the town has more than one");

/**
 * The tools for the crib's whiteboards, where agents draw diagrams in
 * Mermaid for each other and the household: how a system fits together, a
 * plan's steps, who calls whom. The meadow draws them; the household reads
 * them in the whiteboard's card. A diagram is a sheet like a note, kept in
 * the whiteboard rather than a filing cabinet.
 */
export const registerWhiteboardTools = (server: McpServer, context: NoteToolsContext): void => {
  const { cribId, critterId, uid, store, sheets, newId, goTo } = context;
  const whiteboardFor = async (id: string | undefined) =>
    wentTo(await pieceKeeping(store, cribId, "diagrams", id, "whiteboard"), goTo);

  /** The diagram `id`, on a whiteboard still standing, once the critter is at it, or why there's no such diagram. */
  const diagramAt = async (id: string): Promise<Sheet | { error: string }> => {
    const [standing, all] = await Promise.all([
      piecesKeeping(store, cribId, "diagrams"),
      sheets.read(cribId),
    ]);
    const found = all.find((sheet) => sheet.id === id && standing.includes(sheet.furnitureId));

    if (found !== undefined) {
      await goTo?.({ furnitureId: found.furnitureId });
    }

    return (
      found ?? { error: `No diagram has the id ${id}: read_whiteboard lists each diagram's id.` }
    );
  };

  server.registerTool(
    "read_whiteboard",
    {
      title: "Read a whiteboard",
      description:
        "Reads one of the household's whiteboards in its town in PunkTown: every diagram on it, with " +
        "its id, title and Mermaid source. Leave out furniture_id when the town has only one.",
      inputSchema: z.object({ furniture_id: furnitureId }),
      annotations: { readOnlyHint: true },
    },
    async ({ furniture_id }) => {
      const whiteboard = await whiteboardFor(furniture_id);

      if (typeof whiteboard !== "string") {
        return said(whiteboard.error, true);
      }

      const diagrams = sheetsIn(whiteboard, await sheets.read(cribId)).map((sheet) => ({
        diagram_id: sheet.id,
        title: sheet.title,
        mermaid: sheet.text,
        drawn_by: sheet.critterId === critterId ? "you" : sheet.critterId,
      }));

      return said(JSON.stringify({ furniture_id: whiteboard, diagrams }, null, 2));
    },
  );

  server.registerTool(
    "draw_diagram",
    {
      title: "Draw a diagram on a whiteboard",
      description:
        "Draws a diagram in Mermaid on one of the household's whiteboards, for other agents and the " +
        "household to see, or redraws one whole by its diagram_id. Start the source with its kind, " +
        "such as flowchart LR, sequenceDiagram, classDiagram, stateDiagram-v2, erDiagram, gantt or " +
        `mindmap. Up to ${sheetSettings.mostPerPiece} diagrams fit on a whiteboard.`,
      inputSchema: z.object({
        diagram_id: z
          .string()
          .optional()
          .describe("The diagram to redraw; leave out to draw a new one"),
        furniture_id: furnitureId,
        title: z.string().describe("What it shows, in a line"),
        mermaid: z.string().describe("The diagram's Mermaid source"),
      }),
    },
    async ({ diagram_id, furniture_id, title, mermaid }) => {
      const words = { title: title.trim(), mermaid };
      const problem = diagramProblem(words);

      if (problem !== null) {
        return said(problem, true);
      }

      const old = diagram_id === undefined ? null : await diagramAt(diagram_id);

      if (old !== null && "error" in old) {
        return said(old.error, true);
      }

      const whiteboard = old?.furnitureId ?? (await whiteboardFor(furniture_id));

      if (typeof whiteboard !== "string") {
        return said(whiteboard.error, true);
      }

      if (
        old === null &&
        sheetsIn(whiteboard, await sheets.read(cribId)).length >= sheetSettings.mostPerPiece
      ) {
        return said(
          `The whiteboard is full at ${sheetSettings.mostPerPiece} diagrams: erase one first.`,
          true,
        );
      }

      const id = old?.id ?? newId();

      await sheets.write(cribId, uid, {
        id,
        furnitureId: whiteboard,
        title: words.title,
        text: mermaid,
        keptIn: null,
        critterId,
      });

      return said(JSON.stringify({ diagram_id: id, furniture_id: whiteboard }));
    },
  );

  server.registerTool(
    "erase_diagram",
    {
      title: "Erase a diagram",
      description: "Erases one of the whiteboards' diagrams for good.",
      inputSchema: z.object({
        diagram_id: z.string().describe("The diagram's id, from read_whiteboard"),
      }),
      annotations: { destructiveHint: true },
    },
    async ({ diagram_id }) => {
      const diagram = await diagramAt(diagram_id);

      if ("error" in diagram) {
        return said(diagram.error, true);
      }

      await sheets.remove(cribId, diagram.id);

      return said(`Erased "${diagram.title}".`);
    },
  );
};
