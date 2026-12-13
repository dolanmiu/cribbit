import { type CSSProperties, useId } from "react";

import { type NeedKind, needSpecs } from "@cribbit/crib";

import { bandOf } from "../../../../critters/needs/needViews";
import { RefillIcon } from "../../../HudIcon";
import { NeedIcon } from "../../../NeedIcon";

import "../../../needMeter.css";

type NeedMeterProps = {
  kind: NeedKind;
  /** How full the need is, from 0 to 100. */
  level: number;
  /** Whether the critter is topping this need up right now. */
  refilling: boolean;
};

/**
 * One need as a life-sim bar. Length carries the level and the bar's colour
 * bands it, while a meter role gives assistive tech the same reading, so no
 * one has to judge a pastel shade to know a critter is running low. The fill is
 * drawn by CSS rather than a child element, so the meter stays a single leaf.
 */
export const NeedMeter = ({ kind, level, refilling }: NeedMeterProps) => {
  const labelId = useId();
  const band = bandOf(level);
  const reading = [
    `${Math.round(level)}%`,
    band === "low" && "running low",
    refilling && "refilling",
  ].filter(Boolean);

  return (
    <li className="need-meter" data-band={band} data-refilling={refilling}>
      <NeedIcon kind={kind} />
      <span className="need-meter__label" id={labelId}>
        {needSpecs[kind].label}
      </span>
      <div
        aria-labelledby={labelId}
        aria-valuemax={100}
        aria-valuemin={0}
        aria-valuenow={Math.round(level)}
        aria-valuetext={reading.join(", ")}
        className="need-meter__track"
        role="meter"
        style={{ "--need-level": `${level}%` } as CSSProperties}
      />
      <span className="need-meter__cue">{refilling && <RefillIcon />}</span>
    </li>
  );
};
