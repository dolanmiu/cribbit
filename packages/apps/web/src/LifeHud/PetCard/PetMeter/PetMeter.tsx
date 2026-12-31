import { type CSSProperties, type ReactNode, useId } from "react";

import { petBandOf, type PetNeed, petNeedWords } from "@punktown/crib";

import { FunIcon, HungerIcon } from "../../HudIcon";
import { needReading } from "../petCardWords";

import "../../needMeter.css";

/** Each band of a pet's need, as the shared meter colours it. */
const meterBands = { fine: "good", fading: "fair", neglected: "low" } as const;

/** The glyph for each of a pet's needs, the same as a critter's for its like. */
const icons: Readonly<Record<PetNeed, ReactNode>> = {
  fed: <HungerIcon />,
  play: <FunIcon />,
};

/**
 * One of a pet's needs as the same life-sim bar a critter's are, so it reads
 * at a glance, with a meter role saying the same in words for a screen reader.
 */
export const PetMeter = ({ need, level }: { readonly need: PetNeed; readonly level: number }) => {
  const labelId = useId();

  return (
    <li className="need-meter" data-band={meterBands[petBandOf(level)]}>
      {icons[need]}
      <span className="need-meter__label" id={labelId}>
        {petNeedWords[need].label}
      </span>
      <div
        aria-labelledby={labelId}
        aria-valuemax={100}
        aria-valuemin={0}
        aria-valuenow={Math.round(level)}
        aria-valuetext={`${Math.round(level)}%, ${needReading(need, level).toLowerCase()}`}
        className="need-meter__track"
        role="meter"
        style={{ "--need-level": `${level}%` } as CSSProperties}
      />
      <span className="need-meter__cue" />
    </li>
  );
};
