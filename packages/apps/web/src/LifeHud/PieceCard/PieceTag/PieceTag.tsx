import { furnitureSpecs } from "@cribbit/crib";

import type { PlacedFurniture } from "../../../furniture/footprint";
import { FurnitureIcon } from "../../FurnitureIcon";
import { pieceFacts } from "./pieceFacts";

import "./pieceTag.css";

type PieceTagProps = {
  readonly piece: PlacedFurniture;
  /** The names of the critters using it now. */
  readonly users: readonly string[];
  /** Whether it's the whole card, for a piece with nothing else to show, or a smaller tag tied below. */
  readonly whole: boolean;
};

/**
 * A piece's shop tag, tied on with twine: its glyph stamped in ink, what it's
 * for, and a ledger of what critters do there, who's in it now and what it's
 * worth. A piece with nothing else to show is all tag; one with a face of its
 * own, such as a calendar's page, wears a smaller one below it.
 */
export const PieceTag = ({ piece, users, whole }: PieceTagProps) => {
  const { blurb } = furnitureSpecs[piece.kind];

  return (
    <div className="piece-tag" data-whole={whole}>
      <span aria-hidden="true" className="piece-tag__eyelet" />
      <div className="piece-tag__head">
        <span aria-hidden="true" className="piece-tag__stamp">
          <FurnitureIcon kind={piece.kind} />
        </span>
        <p className="piece-tag__blurb">{blurb}</p>
      </div>
      <dl className="piece-tag__ledger">
        {pieceFacts(piece, users).map(({ label, value }) => (
          <div className="piece-tag__fact" key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
};
