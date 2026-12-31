import type { CSSProperties } from "react";

import { fullLevel, hookNumber } from "@punktown/crib";

import { type Growth, growthOf } from "../../../furniture/plantGrowth";
import type { HookFaceProps } from "../faceProps";
import { HookWiring } from "../HookWiring/HookWiring";

import "./plantFace.css";

const growthWords: Readonly<Record<Growth, string>> = {
  wilting: "Wilting",
  growing: "Growing",
  flowering: "Flowering",
};

/**
 * How well the thing a potted plant is wired to is going, as a figure and a
 * bar. It flowers and wilts as the plant in the meadow does.
 */
export const PlantFace = ({ row, askers, onAsk }: HookFaceProps) => {
  const level = row.value === null ? null : hookNumber(row.value);
  const growth = growthOf(level);

  return (
    <>
      <div className="plant-face" data-growth={level === null ? "unwired" : growth}>
        <p className="plant-face__label">
          <span className="plant-face__heading">{row.label}</span>
          {level === null ? (
            <span className="plant-face__hint">{`Not wired up yet. ${row.hint}.`}</span>
          ) : (
            <span className="plant-face__level">{`${level} of ${fullLevel}: ${growthWords[growth]}`}</span>
          )}
        </p>
        <div
          aria-label={row.label}
          aria-valuemax={fullLevel}
          aria-valuemin={0}
          aria-valuenow={level ?? undefined}
          aria-valuetext={
            level === null
              ? "Not wired up yet"
              : `${level} of ${fullLevel}, ${growthWords[growth].toLowerCase()}`
          }
          className="plant-face__gauge"
          role="meter"
          style={{ "--level": (level ?? 0) / fullLevel } as CSSProperties}
        >
          <span className="plant-face__fill" />
        </div>
      </div>
      <div className="piece-card__wiring">
        <HookWiring askers={askers} onAsk={onAsk} row={row} />
      </div>
    </>
  );
};
