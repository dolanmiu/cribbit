import { useId } from "react";

import { Button } from "@cribbit/core/ui/components/button";
import { boardOf, furnitureSpecs } from "@cribbit/crib";
import { isTreasure } from "@cribbit/models";

import type { InhabitedCrib } from "../../crib/cribSnapshot";
import type { PlacedFurniture } from "../../furniture/footprint";
import { milestoneOf } from "../../furniture/treasureWords";
import { CloseIcon } from "../HudIcon";
import { BoardKeeping } from "./BoardKeeping/BoardKeeping";
import { BoardView } from "./BoardView/BoardView";
import { HookItem } from "./HookItem/HookItem";
import { NotesView } from "./NotesView/NotesView";
import { askers, pieceHooks } from "./pieceHooks";
import { WhiteboardView } from "./WhiteboardView/WhiteboardView";

import "../hudCard.css";
import "./pieceCard.css";

type PieceCardProps = {
  piece: PlacedFurniture;
  crib: InhabitedCrib;
  /** Queues a task for a critter; it rejects when the crib turned the write down. */
  onQueue: (critterId: string, title: string) => Promise<void>;
  onClose: () => void;
};

/**
 * A piece of furniture clicked in Live mode, raised over the tray where the
 * critter card sits: what each of its hooks shows, written out in full (the
 * meadow is too small to read it), how an agent wired it, and a way to ask a
 * critter's agent to wire it up. Wiring a hook is work like any other, so it
 * goes on the critter's queue rather than happening here. A kanban board
 * shows its cards instead, a filing cabinet its notes, and a whiteboard its
 * diagrams, which agents keep. A treasure says what turned it up.
 */
export const PieceCard = ({ piece, crib, onQueue, onClose }: PieceCardProps) => {
  const titleId = useId();
  const { name, blurb, keeps } = furnitureSpecs[piece.kind];
  const rows = pieceHooks(piece, crib);
  const canAsk = askers(crib.critters);
  const board = boardOf(piece.id, crib.boards);

  return (
    <section aria-labelledby={titleId} className="hud-card piece-card" data-keeps={keeps}>
      <header className="hud-card__header">
        <h2 className="hud-card__title" id={titleId}>
          {name}
        </h2>
        <Button
          aria-label={`Close the ${name}'s card`}
          className="hud-card__close"
          onClick={onClose}
          size="icon-xs"
          variant="ghost"
        >
          <CloseIcon />
        </Button>
      </header>

      {keeps === "board" && (
        <>
          <BoardView board={board} critters={crib.critters} />
          <BoardKeeping askers={canAsk} board={board} crib={crib} onQueue={onQueue} />
          <p className="hud-card__lede">
            {canAsk.length === 0
              ? "Only a critter with an agent can keep a board: run cribbit in a checkout to bring one."
              : board.keptIn === null
                ? "Critters' agents keep this board with the crib's tools: ask one from its card to add or move a card."
                : "It's changed where it's kept, then copied here."}
          </p>
        </>
      )}
      {keeps === "notes" && (
        <>
          <NotesView askers={canAsk} crib={crib} furnitureId={piece.id} onQueue={onQueue} />
          <p className="hud-card__lede">
            {canAsk.length === 0
              ? "Only a critter with an agent can file notes: run cribbit in a checkout to bring one."
              : "Critters' agents file notes here for each other with the crib's tools."}
          </p>
        </>
      )}
      {keeps === "diagrams" && (
        <>
          <WhiteboardView furnitureId={piece.id} sheets={crib.sheets} />
          <p className="hud-card__lede">
            {canAsk.length === 0
              ? "Only a critter with an agent can draw here: run cribbit in a checkout to bring one."
              : "Critters' agents draw diagrams here with the crib's tools: ask one from its card to draw something."}
          </p>
        </>
      )}
      {isTreasure(piece.kind) && (
        <p className="hud-card__lede">{`${blurb}. Found with ${milestoneOf(piece.kind)}.`}</p>
      )}
      {keeps !== undefined || isTreasure(piece.kind) ? null : rows.length === 0 ? (
        <p className="hud-card__lede">{`Nothing on the ${name} to wire up.`}</p>
      ) : (
        <>
          <ul className="piece-card__hooks">
            {rows.map((row) => (
              <HookItem
                askers={canAsk}
                key={row.key}
                onAsk={(critterId) => onQueue(critterId, row.wireUp)}
                row={row}
              />
            ))}
          </ul>
          <p className="hud-card__lede">
            {canAsk.length === 0
              ? "Only a critter with an agent can wire a hook up: run cribbit in a checkout to bring one."
              : "Wiring a hook, and looking it up again, are tasks for that critter's agent."}
          </p>
        </>
      )}
    </section>
  );
};
