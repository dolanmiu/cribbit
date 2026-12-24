import { Eye, Hammer, Nut, Pause, Play, SlidersHorizontal, Store } from "lucide-react";
import { useState } from "react";

import { CritterPortrait } from "../../src/ui/critters/CritterPortrait";

const household = [
  { name: "Bramble", species: "bear", state: "review" },
  { name: "Clover", species: "rabbit", state: "blocked" },
  { name: "Pip", species: "frog", state: "working" },
] as const;

const modes = [
  { name: "Live", Icon: Eye },
  { name: "Build", Icon: Hammer },
  { name: "Buy", Icon: Store },
] as const;

/** The tray along the bottom in the kit's style, with everything today's has. */
export const Tray = ({
  showsCritter,
  onCritter,
}: {
  showsCritter: boolean;
  onCritter: () => void;
}) => {
  const [isPlaying, setIsPlaying] = useState(true);
  const [mode, setMode] = useState<(typeof modes)[number]["name"]>("Live");

  return (
    <section aria-label="Meadow controls" className="tray">
      <div className="tray__critters">
        {household.map(({ name, species, state }, index) => (
          <button
            aria-label={name}
            aria-pressed={index === 0 && showsCritter}
            data-state={state}
            key={name}
            onClick={index === 0 ? onCritter : undefined}
            type="button"
          >
            <CritterPortrait species={species} />
          </button>
        ))}
        <p>
          <b>Bramble</b>
          <span>Relisted the unsold lamps</span>
        </p>
      </div>
      <div className="tray__middle">
        <p>
          <b>Mossbell Meadow</b>
          <span>
            <Nut aria-label="Acorns" size={14} /> 120
          </span>
        </p>
        <button
          aria-label={isPlaying ? "Pause" : "Play"}
          className="tray__icon"
          onClick={() => setIsPlaying(!isPlaying)}
          type="button"
        >
          {isPlaying ? <Pause aria-hidden size={17} /> : <Play aria-hidden size={17} />}
        </button>
        <button aria-label="Options" className="tray__icon" type="button">
          <SlidersHorizontal aria-hidden size={17} />
        </button>
      </div>
      <div aria-label="Mode" className="tray__modes" role="group">
        {modes.map(({ name, Icon }) => (
          <button
            aria-pressed={mode === name}
            key={name}
            onClick={() => setMode(name)}
            type="button"
          >
            <Icon aria-hidden size={17} />
            {name}
          </button>
        ))}
      </div>
    </section>
  );
};
