import { type CSSProperties, useId, useState } from "react";

import { Button } from "@punktown/core/ui/components/button";
import {
  type Habitat,
  justTended,
  type StoredTank,
  tankBandOf,
  type TankCare,
  tankCares,
  tankCareWords,
  tankLevelsAt,
} from "@punktown/crib";
import type { AquaticPlantKind, FurnitureKind } from "@punktown/models";

import type { OpenCrib } from "../../../crib/cribSnapshot";
import { AquariumView } from "./AquariumView/AquariumView";
import { TerrariumView } from "./TerrariumView/TerrariumView";

import "./tankFace.css";

type TankFaceProps = {
  readonly pieceId: string;
  readonly kind: FurnitureKind;
  readonly habitat: Habitat;
  /** How it was last kept, or `null` if that's not been heard. */
  readonly tank: StoredTank | null;
  /** The meadow minute now, which its upkeep falls by. */
  readonly minute: number;
  /** What's planted in an aquarium, from the back to the top (`plantsIn`). */
  readonly plants: readonly AquaticPlantKind[];
  readonly onKeep: OpenCrib["keepTank"];
};

/** How keeping the tank has gone: not tried, on its way to the crib, or turned down. */
type Keeping = "idle" | "keeping" | "failed";

/** What a tank that was just tended says, so whoever did it sees it took. */
const tendedNote: Readonly<Record<Habitat, string>> = {
  aquarium: "Fed just now: the fish are tucking in.",
  terrarium: "Misted just now: the leaves are dewy.",
};

/**
 * A fish tank or terrarium, looked into: its fish or creature going about
 * its day, as well kept as it is, with a meter for each care and the button
 * that does it. Upkeep falls as the meadow's clock runs and anyone in the
 * crib can see to it, so a household keeps its tanks between them.
 */
export const TankFace = ({
  pieceId,
  kind,
  habitat,
  tank,
  minute,
  plants,
  onKeep,
}: TankFaceProps) => {
  const [keeping, setKeeping] = useState<Keeping>("idle");
  const levels = tankLevelsAt(habitat, tank, minute);
  const look = {
    tend: tankBandOf(levels.tend),
    clean: tankBandOf(levels.clean),
    tended: justTended(tank, minute),
    plants,
  };
  const words = tankCareWords[habitat];
  const labelIds = { tend: useId(), clean: useId() };

  const keep = (care: TankCare) => {
    setKeeping("keeping");
    onKeep(pieceId, care).then(
      () => setKeeping("idle"),
      () => setKeeping("failed"),
    );
  };

  return (
    <figure
      className="tank-face"
      data-clean={look.clean}
      data-habitat={habitat}
      data-tend={look.tend}
    >
      <div className="tank-view">
        {kind === "fishbowl" || kind === "fish-tank" || kind === "aquarium" ? (
          <AquariumView kind={kind} look={look} />
        ) : kind === "moss-jar" || kind === "terrarium" || kind === "vivarium" ? (
          <TerrariumView kind={kind} look={look} />
        ) : null}
      </div>
      <ul className="tank-face__cares">
        {tankCares.map((care) => {
          const level = Math.round(levels[care]);
          const band = look[care];
          const { label, action, bands } = words[care];

          return (
            <li className="tank-face__care" data-band={band} key={care}>
              <span className="tank-face__label" id={labelIds[care]}>
                {label}
              </span>
              <div
                aria-labelledby={labelIds[care]}
                aria-valuemax={100}
                aria-valuemin={0}
                aria-valuenow={level}
                aria-valuetext={`${bands[band]}, ${level}%`}
                className="tank-face__track"
                role="meter"
                style={{ "--tank-level": `${level}%` } as CSSProperties}
              />
              <span className="tank-face__word">{bands[band]}</span>
              <Button
                className="tank-face__keep"
                disabled={keeping === "keeping"}
                onClick={() => keep(care)}
                size="sm"
                variant="outline"
              >
                {action}
              </Button>
            </li>
          );
        })}
      </ul>
      <figcaption aria-live="polite" className="hud-card__lede">
        {keeping === "failed"
          ? "That didn't take. Try again?"
          : look.tended
            ? tendedNote[habitat]
            : "Anyone in the town can see to it, and critters love to watch."}
      </figcaption>
    </figure>
  );
};
