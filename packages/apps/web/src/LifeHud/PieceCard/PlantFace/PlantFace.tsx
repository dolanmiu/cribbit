import type { CSSProperties } from "react";

import { fullLevel, hookNumber } from "@cribbit/crib";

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
 * A potted plant's garden stake: a wooden marker pushed into the soil, with
 * how well the thing it's wired to is going marked up its length, as a
 * gardener marks a seedling's height. It flowers and wilts as the plant in
 * the meadow does.
 */
export const PlantFace = ({ row, askers, onAsk }: HookFaceProps) => {
  const level = row.value === null ? null : hookNumber(row.value);
  const growth = growthOf(level);

  return (
    <>
      <div className="plant-stake" data-growth={level === null ? "unwired" : growth}>
        <div className="plant-stake__post">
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
            className="plant-stake__gauge"
            role="meter"
            style={{ "--level": (level ?? 0) / fullLevel } as CSSProperties}
          >
            <span className="plant-stake__fill" />
          </div>
          <span aria-hidden="true" className="plant-stake__pot" />
        </div>
        <p className="plant-stake__label">
          <span className="plant-stake__heading">{row.label}</span>
          {level === null ? (
            <span className="plant-stake__hint">{`Not wired up yet. ${row.hint}.`}</span>
          ) : (
            <span className="plant-stake__level">{`${level} of ${fullLevel}: ${growthWords[growth]}`}</span>
          )}
        </p>
      </div>
      <div className="piece-card__wiring">
        <HookWiring askers={askers} onAsk={onAsk} row={row} />
      </div>
    </>
  );
};
