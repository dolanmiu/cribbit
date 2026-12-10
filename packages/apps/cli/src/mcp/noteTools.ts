import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

import { furnitureSpecs, type Sheet, sheetProblem, sheetsIn } from "@cribbit/crib";
import type { FurnishingsStore, SheetStore } from "@cribbit/crib/firestore";
import { hookMinutes, sheetSettings } from "@cribbit/models";

import { keptProblem } from "./keptProblem";
import { said } from "./said";

/** Who the note tools act for, and where they read and write the crib's notes. */
export type NoteToolsContext = {
  readonly cribId: string;
  readonly critterId: string;
  readonly uid: string;
  readonly store: Pick<FurnishingsStore, "read">;
  readonly sheets: Pick<SheetStore, "read" | "write" | "remove">;
  readonly newId: () => string;
};

/** Where a note is kept, as an agent reads it, or `null` when it's kept here. */
const keptInOf = ({ keptIn }: Sheet, critterId: string) =>
  keptIn === null
    ? null
    : {
        where: keptIn.where,
        wiring: keptIn.wiring,
        every_minutes: keptIn.everyMinutes,
        copied_by: keptIn.critterId === critterId ? "you" : keptIn.critterId,
      };

const noteId = z.string().describe("The note's id, from list_notes");
const furnitureId = z
  .string()
  .optional()
  .describe("The filing cabinet's id, if the crib has more than one");

/**
 * The tools for the notes the crib's filing cabinets keep: named sheets of
 * text agents file for each other and the household to read, such as how a
 * project releases or what was decided. A note can be a copy of a page kept
 * elsewhere, such as in Notion, which an agent copies here with its own
 * tools, since Cribbit never reaches Notion itself.
 */
export const registerNoteTools = (server: McpServer, context: NoteToolsContext): void => {
  const { cribId, critterId, uid, store, sheets, newId } = context;

  /** The cabinets standing in the crib. */
  const cabinets = async (): Promise<string[]> => {
    const { furniture } = await store.read(cribId);

    return furniture
      .filter(({ kind }) => furnitureSpecs[kind].keeps === "notes")
      .map(({ id }) => id);
  };

  /** The cabinet a new note goes in, or why there's none to choose. */
  const cabinetFor = async (
    furnitureId: string | undefined,
  ): Promise<string | { error: string }> => {
    const standing = await cabinets();
    const chosen = furnitureId ?? (standing.length === 1 ? standing[0] : undefined);

    if (chosen !== undefined && standing.includes(chosen)) {
      return chosen;
    }

    return {
      error:
        standing.length === 0
          ? "No filing cabinet stands in the crib: the household buys one in the meadow's shop."
          : `Name which filing cabinet with furniture_id: ${standing.join(", ")}.`,
    };
  };

  /** The note `id`, in a cabinet still standing, or why there's no such note. */
  const noteAt = async (id: string): Promise<Sheet | { error: string }> => {
    const [standing, all] = await Promise.all([cabinets(), sheets.read(cribId)]);
    const found = all.find((sheet) => sheet.id === id && standing.includes(sheet.furnitureId));

    return found ?? { error: `No note has the id ${id}: list_notes lists each note's id.` };
  };

  /**
   * Writes a note, new or over an old one, once its words, its cabinet and
   * where it's kept all check out.
   */
  const file = async (
    input: { note_id?: string; furniture_id?: string; title: string; text: string },
    keptIn: Sheet["keptIn"],
    copying: boolean,
  ) => {
    const words = { title: input.title.trim(), text: input.text };
    const problem = sheetProblem(words);

    if (problem !== null) {
      return said(problem, true);
    }

    const old = input.note_id === undefined ? null : await noteAt(input.note_id);

    if (old !== null && "error" in old) {
      return said(old.error, true);
    }

    if (old !== null && old.keptIn !== null && !copying) {
      return said(
        `This note is kept in ${old.keptIn.where}: change it there, then copy it here with copy_note.`,
        true,
      );
    }

    const cabinet = old?.furnitureId ?? (await cabinetFor(input.furniture_id));

    if (typeof cabinet !== "string") {
      return said(cabinet.error, true);
    }

    const held = sheetsIn(cabinet, await sheets.read(cribId));

    if (old === null && held.length >= sheetSettings.mostPerPiece) {
      return said(
        `The filing cabinet is full at ${sheetSettings.mostPerPiece} notes: take one away first.`,
        true,
      );
    }

    const id = old?.id ?? newId();

    await sheets.write(cribId, uid, { id, furnitureId: cabinet, ...words, keptIn, critterId });

    return said(JSON.stringify({ note_id: id, furniture_id: cabinet }));
  };

  server.registerTool(
    "list_notes",
    {
      title: "List the filing cabinets' notes",
      description:
        "Lists the notes filed in the household's filing cabinets in its Cribbit crib: each one's " +
        "id, title, how long it is, and where it's kept if it's a copy. Read one with read_note.",
      inputSchema: z.object({ furniture_id: furnitureId }),
      annotations: { readOnlyHint: true },
    },
    async ({ furniture_id }) => {
      const standing = await cabinets();
      const all = await sheets.read(cribId);
      const shown = standing.filter((id) => furniture_id === undefined || id === furniture_id);

      return said(
        JSON.stringify(
          shown.flatMap((cabinet) =>
            sheetsIn(cabinet, all).map((sheet) => ({
              note_id: sheet.id,
              furniture_id: cabinet,
              title: sheet.title,
              characters: sheet.text.length,
              kept_in: keptInOf(sheet, critterId),
            })),
          ),
          null,
          2,
        ),
      );
    },
  );

  server.registerTool(
    "read_note",
    {
      title: "Read a note",
      description: "Reads one of the filing cabinets' notes whole.",
      inputSchema: z.object({ note_id: noteId }),
      annotations: { readOnlyHint: true },
    },
    async ({ note_id }) => {
      const note = await noteAt(note_id);

      return "error" in note
        ? said(note.error, true)
        : said(
            JSON.stringify(
              {
                note_id: note.id,
                title: note.title,
                text: note.text,
                kept_in: keptInOf(note, critterId),
              },
              null,
              2,
            ),
          );
    },
  );

  server.registerTool(
    "write_note",
    {
      title: "File a note",
      description:
        "Files a note in one of the household's filing cabinets for other agents and the household " +
        "to read, or rewrites one whole by its note_id. Keep each to a page or so, " +
        `up to ${sheetSettings.textLength} characters. A note copied from elsewhere is changed ` +
        "there, then copied again with copy_note.",
      inputSchema: z.object({
        note_id: z.string().optional().describe("The note to rewrite; leave out to file a new one"),
        furniture_id: furnitureId,
        title: z.string().describe("What it's called, in a line"),
        text: z.string().describe("What it says, in Markdown"),
      }),
    },
    async (input) => file(input, null, false),
  );

  server.registerTool(
    "copy_note",
    {
      title: "Copy a note from where it's kept",
      description:
        "Files a copy of a page kept outside the crib, such as a Notion page, in one of the " +
        "household's filing cabinets, or copies it again over its old copy by note_id. Read the " +
        "page where it's kept with your other tools first. Say where it's kept as a link and how " +
        "you copied it, so it can be copied again the same way: every_minutes is how often " +
        `(0 for only when asked, or ${hookMinutes.least} to ${hookMinutes.most}).`,
      inputSchema: z.object({
        note_id: z.string().optional().describe("Its old copy, to copy over"),
        furniture_id: furnitureId,
        title: z.string().describe("What it's called, in a line"),
        text: z.string().describe("What it says, in Markdown"),
        where: z.string().describe("Its web address where it's kept, such as a Notion page's link"),
        wiring: z.string().describe("How you copied it, so it can be copied again the same way"),
        every_minutes: z.number().int().optional().describe("How often to copy it again"),
      }),
    },
    async ({ where, wiring, every_minutes = 0, ...input }) => {
      const keptIn = { where: where.trim(), wiring: wiring.trim(), everyMinutes: every_minutes };
      const problem = keptProblem(keptIn, "note");

      return problem === null ? file(input, { ...keptIn, critterId }, true) : said(problem, true);
    },
  );

  server.registerTool(
    "keep_note_here",
    {
      title: "Keep a note in the crib",
      description:
        "Stops copying a note from where it was kept: it keeps what it says, and from now on is " +
        "rewritten here with write_note.",
      inputSchema: z.object({ note_id: noteId }),
    },
    async ({ note_id }) => {
      const note = await noteAt(note_id);

      if ("error" in note || note.keptIn === null) {
        return said("error" in note ? note.error : "The note is kept here already.", true);
      }

      const { id, furnitureId, title, text } = note;

      await sheets.write(cribId, uid, { id, furnitureId, title, text, keptIn: null, critterId });

      return said("The note is kept here now, no longer copied.");
    },
  );

  server.registerTool(
    "remove_note",
    {
      title: "Take a note away",
      description: "Takes one of the filing cabinets' notes away for good.",
      inputSchema: z.object({ note_id: noteId }),
      annotations: { destructiveHint: true },
    },
    async ({ note_id }) => {
      const note = await noteAt(note_id);

      if ("error" in note) {
        return said(note.error, true);
      }

      await sheets.remove(cribId, note.id);

      return said(`Took "${note.title}" away.`);
    },
  );
};
