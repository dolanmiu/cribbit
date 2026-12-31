import { furnitureSpecs } from "@punktown/crib";
import type { PlacedFurniture } from "@punktown/crib/ground";

import { pieceFacts } from "./pieceFacts";

import "./pieceAbout.css";

type PieceAboutProps = {
  readonly piece: PlacedFurniture;
  /** The names of the critters using it now. */
  readonly users: readonly string[];
};

/**
 * What there is to know of a piece, under whatever it shows: what it's for,
 * what critters do there, who's at it now and what it's worth. For a piece
 * that shows nothing else, such as a rug, this is its whole card.
 */
export const PieceAbout = ({ piece, users }: PieceAboutProps) => {
  return (
    <div className="piece-about">
      <p className="piece-about__blurb">{furnitureSpecs[piece.kind].blurb}</p>
      <dl className="piece-about__list">
        {pieceFacts(piece, users).map(({ label, value }) => (
          <div className="piece-about__fact" key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
};
