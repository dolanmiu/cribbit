import { type ComponentType, useId } from "react";

import { Button } from "@cribbit/core/ui/components/button";
import {
  boardOf,
  furnitureSpecs,
  larderByPiece,
  plantingOf,
  plantRoomOf,
  plantsIn,
  tankOf,
} from "@cribbit/crib";
import type { PlacedFurniture } from "@cribbit/crib/ground";
import type { FurnitureKind } from "@cribbit/models";

import type { InhabitedCrib, OpenCrib } from "../../crib/cribSnapshot";
import type { Household } from "../../critters/critter";
import { CloseIcon } from "../HudIcon";
import { BoardKeeping } from "./BoardKeeping/BoardKeeping";
import { BoardView } from "./BoardView/BoardView";
import { CalendarFace } from "./CalendarFace/CalendarFace";
import { Errands } from "./Errands/Errands";
import type { HookFaceProps } from "./faceProps";
import { HookItem } from "./HookItem/HookItem";
import { LarderFace } from "./LarderFace/LarderFace";
import { LetterboxFace } from "./LetterboxFace/LetterboxFace";
import { NotesView } from "./NotesView/NotesView";
import { PieceAbout } from "./PieceAbout/PieceAbout";
import { askers, pieceHooks } from "./pieceHooks";
import { PlantFace } from "./PlantFace/PlantFace";
import { Planting } from "./Planting/Planting";
import { TankFace } from "./TankFace/TankFace";
import { WhiteboardView } from "./WhiteboardView/WhiteboardView";

import "../hudCard.css";
import "./pieceCard.css";

type PieceCardProps = {
  piece: PlacedFurniture;
  crib: InhabitedCrib;
  /** The critters using the piece now, by id. */
  using?: readonly string[];
  /** Queues a task for a critter; it rejects when the crib turned the write down. */
  onQueue: (critterId: string, title: string) => Promise<void>;
  /** Opens the grocery shop, from a fridge, freezer or pantry. */
  onShop: () => void;
  /** Opens the pet shop, from an aquarium, for plants. */
  onPetShop: () => void;
  /** The household as the meadow lives it now, and the minute it's at, for who to send and whether they've come. */
  household: Household;
  minute: number;
  /** Who goes to the piece unless another is picked: the critter picked last. */
  sender: string;
  onSend: OpenCrib["sendCritter"];
  /** Feeds, mists or cleans a fish tank or terrarium. */
  onKeepTank: OpenCrib["keepTank"];
  /** Plants one of the crib's plants in an aquarium, or takes one out. */
  onPlant: OpenCrib["plant"];
  onTakeOutPlant: OpenCrib["takeOutPlant"];
  onClose: () => void;
};

/** The pieces whose hook has a face of its own, drawn as the thing it is. */
const hookFaces: Partial<Record<FurnitureKind, ComponentType<HookFaceProps>>> = {
  calendar: CalendarFace,
  letterbox: LetterboxFace,
  "potted-plant": PlantFace,
};

/** What a filing cabinet or whiteboard says of who keeps it, with a critter's agent to ask or without. */
const keepersLede = {
  notes: {
    without: "Only a critter with an agent can file notes: run cribbit in a checkout to bring one.",
    with: "Critters' agents file notes here for each other with the crib's tools.",
  },
  diagrams: {
    without: "Only a critter with an agent can draw here: run cribbit in a checkout to bring one.",
    with: "Critters' agents draw diagrams here with the crib's tools: ask one from its card to draw something.",
  },
} as const;

/**
 * A piece of furniture clicked in Live mode, raised over the tray where the
 * critter card sits, writing out in full what the meadow is too small to
 * read: a calendar's today, a letterbox's letters, a plant's progress, a
 * board's cards, a filing cabinet's notes, a whiteboard's diagrams, what's
 * in a fridge, freezer or pantry, and how well a tank is kept and what's
 * planted in it. Under that is what the piece is for, who's at it and what
 * it's worth, or for a treasure, what turned it up.
 *
 * A hook's face also says how an agent wired it and asks a critter's agent to
 * wire it up. Wiring a hook is work like any other, so it goes on the
 * critter's queue rather than happening here. A piece a critter can be sent
 * to, such as a television or a fridge, has buttons to send one.
 */
export const PieceCard = ({
  piece,
  crib,
  using = [],
  onQueue,
  onShop,
  onPetShop,
  household,
  minute,
  sender,
  onSend,
  onKeepTank,
  onPlant,
  onTakeOutPlant,
  onClose,
}: PieceCardProps) => {
  const titleId = useId();
  const { name, keeps, holds, habitat } = furnitureSpecs[piece.kind];
  const rows = pieceHooks(piece, crib);
  const canAsk = askers(crib.critters);
  const board = boardOf(piece.id, crib.boards);
  const Face = hookFaces[piece.kind];
  const users = using.flatMap(
    (id) => crib.critters.find((critter) => critter.id === id)?.name ?? [],
  );

  return (
    <section
      aria-labelledby={titleId}
      className="hud-card piece-card"
      data-face={
        Face !== undefined
          ? piece.kind
          : (keeps ?? (holds !== undefined ? "larder" : habitat !== undefined ? "tank" : "none"))
      }
    >
      <header className="hud-head">
        <h2 className="hud-head__name" id={titleId}>
          {name}
        </h2>
        <Button
          aria-label={`Close the ${name}'s card`}
          className="hud-head__close"
          onClick={onClose}
          size="icon-sm"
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
        <NotesView askers={canAsk} crib={crib} furnitureId={piece.id} onQueue={onQueue} />
      )}
      {keeps === "diagrams" && <WhiteboardView furnitureId={piece.id} sheets={crib.sheets} />}
      {(keeps === "notes" || keeps === "diagrams") && (
        <p className="hud-card__lede">
          {keepersLede[keeps][canAsk.length === 0 ? "without" : "with"]}
        </p>
      )}

      {holds !== undefined && (
        <LarderFace
          holds={holds}
          kept={larderByPiece(crib.furniture, crib.larder).get(piece.id) ?? []}
          onShop={onShop}
        />
      )}

      {habitat !== undefined && (
        <TankFace
          habitat={habitat}
          kind={piece.kind}
          minute={minute}
          onKeep={onKeepTank}
          pieceId={piece.id}
          plants={plantsIn(plantingOf(crib.plantings, piece.id))}
          tank={tankOf(crib.tanks, piece.id)}
        />
      )}

      {plantRoomOf(piece.kind) > 0 && (
        <Planting
          kind={piece.kind}
          onPlant={onPlant}
          onShop={onPetShop}
          onTakeOut={onTakeOutPlant}
          pieceId={piece.id}
          planting={plantingOf(crib.plantings, piece.id)}
          stock={crib.petStock}
        />
      )}

      {keeps === undefined && rows.length > 0 && (
        <>
          {Face === undefined ? (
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
          ) : (
            rows.map((row) => (
              <Face
                askers={canAsk}
                key={row.key}
                onAsk={(critterId) => onQueue(critterId, row.wireUp)}
                row={row}
              />
            ))
          )}
          <p className="hud-card__lede">
            {canAsk.length === 0
              ? "Only a critter with an agent can wire a hook up: run cribbit in a checkout to bring one."
              : "Wiring a hook, and looking it up again, are tasks for that critter's agent."}
          </p>
        </>
      )}

      <Errands
        household={household}
        kind={piece.kind}
        minute={minute}
        onSend={onSend}
        pieceId={piece.id}
        sender={sender}
        using={using}
      />

      <PieceAbout piece={piece} users={users} />
    </section>
  );
};
