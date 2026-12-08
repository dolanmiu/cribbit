import { useId } from "react";

import { Button } from "@cribbit/core/ui/components/button";
import { furnitureSpecs } from "@cribbit/crib";

import type { InhabitedCrib } from "../../crib/cribSnapshot";
import type { PlacedFurniture } from "../../furniture/footprint";
import { CloseIcon } from "../HudIcon";
import { HookItem } from "./HookItem/HookItem";
import { askers, pieceHooks } from "./pieceHooks";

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
 * goes on the critter's queue rather than happening here.
 */
export function PieceCard({ piece, crib, onQueue, onClose }: PieceCardProps) {
  const titleId = useId();
  const { name } = furnitureSpecs[piece.kind];
  const rows = pieceHooks(piece, crib);
  const canAsk = askers(crib.critters);

  return (
    <section aria-labelledby={titleId} className="hud-card piece-card">
      <header className="piece-card__header">
        <h2 className="piece-card__title" id={titleId}>
          {name}
        </h2>
        <Button
          aria-label={`Close the ${name}'s card`}
          className="piece-card__close"
          onClick={onClose}
          size="icon-xs"
          variant="ghost"
        >
          <CloseIcon />
        </Button>
      </header>

      {rows.length === 0 ? (
        <p className="piece-card__lede">{`Nothing on the ${name} to wire up.`}</p>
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
          <p className="piece-card__lede">
            {canAsk.length === 0
              ? "Only a critter with an agent can wire a hook up: run cribbit in a checkout to bring one."
              : "Wiring a hook, and looking it up again, are tasks for that critter's agent."}
          </p>
        </>
      )}
    </section>
  );
}
