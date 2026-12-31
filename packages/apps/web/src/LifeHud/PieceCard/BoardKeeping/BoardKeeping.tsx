import { asksToCopy, type Board, copyAgainTitle, keepElsewhereTitle } from "@punktown/crib";

import type { CribSnapshot } from "../../../crib/cribSnapshot";
import { CopiedFrom } from "../KeptElsewhere/CopiedFrom";
import { KeepElsewhereForm } from "../KeptElsewhere/KeepElsewhereForm";
import { inHandOf } from "../KeptElsewhere/keptElsewhere";
import type { Asker } from "../pieceHooks";

type BoardKeepingProps = {
  readonly board: Board;
  readonly crib: Pick<CribSnapshot, "critters" | "tasks">;
  /** The critters whose agents could copy it. */
  readonly askers: readonly Asker[];
  /** Queues a task for a critter; it rejects when the crib turned the write down. */
  readonly onQueue: (critterId: string, title: string) => Promise<void>;
};

/**
 * Where a kanban board is kept. A board copied from elsewhere, such as a
 * Notion database, says where and asks a critter to copy it again; a board
 * kept here offers to keep it somewhere else, from an address a player
 * pastes.
 */
export const BoardKeeping = ({ board, crib, askers, onQueue }: BoardKeepingProps) => {
  const { furnitureId, keptIn } = board;
  const inHand = inHandOf(crib, (title) => asksToCopy(furnitureId, title));

  return (
    <div className="hud-slip">
      {keptIn !== null ? (
        <CopiedFrom
          askers={askers}
          crib={crib}
          inHand={inHand}
          keptIn={keptIn}
          onAsk={(critterId) => onQueue(critterId, copyAgainTitle(furnitureId))}
        />
      ) : (
        <div className="kept-elsewhere">
          <p className="kept-elsewhere__label">Kept in the crib</p>
          <KeepElsewhereForm
            askers={askers}
            asking="keep it there"
            inHand={inHand}
            label="Keep it somewhere else, such as Notion"
            onAsk={(critterId, where) => onQueue(critterId, keepElsewhereTitle(furnitureId, where))}
          />
        </div>
      )}
    </div>
  );
};
