import {
  asksToFile,
  copySheetAgainTitle,
  fileCopyTitle,
  type Sheet,
  sheetsIn,
} from "@cribbit/crib";

import type { CribSnapshot } from "../../../crib/cribSnapshot";
import { CopiedFrom } from "../KeptElsewhere/CopiedFrom";
import { KeepElsewhereForm } from "../KeptElsewhere/KeepElsewhereForm";
import { inHandOf } from "../KeptElsewhere/keptElsewhere";
import type { Asker } from "../pieceHooks";

import "./notesView.css";

type NotesViewProps = {
  readonly furnitureId: string;
  readonly crib: Pick<CribSnapshot, "critters" | "tasks" | "sheets">;
  /** The critters whose agents could file a note. */
  readonly askers: readonly Asker[];
  /** Queues a task for a critter; it rejects when the crib turned the write down. */
  readonly onQueue: (critterId: string, title: string) => Promise<void>;
};

/**
 * A filing cabinet's notes, in its open drawer under a brass label holder,
 * each a manila folder showing its title on its tab until opened, since a
 * note can run to a page. A note copied from elsewhere says where and asks a
 * critter to copy it again; under them, a player can ask a critter to file a
 * copy of a page kept elsewhere, such as in Notion.
 */
export const NotesView = ({ furnitureId, crib, askers, onQueue }: NotesViewProps) => {
  const notes = sheetsIn(furnitureId, crib.sheets);
  const copyAgain = (note: Sheet) => (critterId: string) =>
    onQueue(critterId, copySheetAgainTitle(note.id));

  return (
    <div className="notes-view">
      <div className="notes-view__drawer">
        <span aria-hidden="true" className="notes-view__holder">
          Notes
        </span>
        {notes.length === 0 ? (
          <p className="notes-view__empty">Nothing filed yet.</p>
        ) : (
          <ul aria-label="Notes" className="notes-view__list">
            {notes.map((note) => (
              <li className="notes-view__note" key={note.id}>
                <details>
                  <summary className="notes-view__title">{note.title}</summary>
                  <p className="notes-view__text">{note.text}</p>
                  {note.keptIn !== null && (
                    <CopiedFrom
                      askers={askers}
                      crib={crib}
                      inHand={inHandOf(crib, (title) => asksToFile(title, furnitureId, note.id))}
                      keptIn={note.keptIn}
                      onAsk={copyAgain(note)}
                    />
                  )}
                </details>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="hud-slip">
        <KeepElsewhereForm
          askers={askers}
          asking="file a copy"
          inHand={inHandOf(crib, (title) => asksToFile(title, furnitureId))}
          label="File a copy of a page kept elsewhere, such as in Notion"
          onAsk={(critterId, where) => onQueue(critterId, fileCopyTitle(furnitureId, where))}
        />
      </div>
    </div>
  );
};
