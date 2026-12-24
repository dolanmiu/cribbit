import { useState } from "react";

import type { SampleName } from "../useSampleView";
import { CritterCard } from "./CritterCard";
import meadow from "./meadow.jpg";
import { pieces } from "./pieces";
import { PieceView } from "./PieceView";
import { Tray } from "./Tray";

import "./stage.css";

/** The meadow with a piece of furniture open, as the app would show it. */
export const Stage = ({
  open,
  onOpen,
}: {
  open: SampleName | undefined;
  onOpen: (name: SampleName | undefined) => void;
}) => {
  const [showsCritter, setShowsCritter] = useState(true);

  return (
    <div className="stage">
      <div className="stage__scene">
        <img alt="A green island meadow with critters, desks and furniture" src={meadow} />
        {pieces.map(({ name, label, x, y }) => (
          <button
            aria-pressed={open === name}
            className="stage__tag"
            key={name}
            onClick={() => onOpen(name)}
            style={{ left: `${x}%`, top: `${y}%` }}
            type="button"
          >
            {label}
          </button>
        ))}
      </div>
      {open && (
        <div className="stage__view">
          <PieceView key={open} name={open} onClose={() => onOpen(undefined)} />
        </div>
      )}
      {showsCritter && <CritterCard onClose={() => setShowsCritter(false)} />}
      <Tray onCritter={() => setShowsCritter(!showsCritter)} showsCritter={showsCritter} />
    </div>
  );
};
