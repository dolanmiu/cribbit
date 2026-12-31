import type { CSSProperties, ReactNode } from "react";

import { placedPlants, type PlantPlace } from "@punktown/crib";
import type { AquaticPlantKind } from "@punktown/models";

export type AquariumKind = "fishbowl" | "fish-tank" | "aquarium";

/** Where plants root on the card, across, by where each grows, taken in turn as in the meadow. */
const spots: Readonly<Record<AquariumKind, Readonly<Record<PlantPlace, readonly number[]>>>> = {
  fishbowl: {
    back: [100, 140],
    middle: [108, 134],
    front: [112, 128],
    surface: [110, 132],
  },
  "fish-tank": {
    back: [30, 205, 48, 120],
    middle: [64, 212, 100, 128],
    front: [84, 196, 116, 56],
    surface: [60, 190, 115, 150],
  },
  aquarium: {
    back: [24, 216, 98, 160, 46, 196, 128],
    middle: [28, 208, 76, 112, 196, 54, 160],
    front: [92, 170, 118, 52, 206, 150, 72],
    surface: [52, 186, 120, 30, 210, 150, 90],
  },
};

/** How far down the sand each place roots, so the back stands behind the front. */
const rootAt: Readonly<Record<PlantPlace, number>> = {
  back: 107,
  middle: 109,
  front: 112,
  surface: 108,
};

/** How tall each plant grows, as a share of the water's depth. */
const tallness: Readonly<Record<AquaticPlantKind, number>> = {
  eelgrass: 0.85,
  hornwort: 0.7,
  "red-ludwigia": 0.62,
  "amazon-sword": 0.48,
  "java-fern": 0.4,
  "moss-ball": 0,
  "water-lily": 1,
};

/** A plant drawn growing up from (0, 0): `tall` high, in water `depth` deep. */
type Drawn = { readonly tall: number; readonly depth: number };

const shapes: Readonly<Record<AquaticPlantKind, (drawn: Drawn) => ReactNode>> = {
  eelgrass: ({ tall }) => (
    <g fill="none" stroke="#6fa86a" strokeLinecap="round" strokeWidth="3">
      {[-4, 0, 4].map((x, index) => {
        const high = tall * (1 - index * 0.12);

        return (
          <path
            d={`M${x} 0 C ${x - 7} ${-high / 3}, ${x + 7} ${(-high * 2) / 3}, ${x + 2} ${-high}`}
            key={x}
          />
        );
      })}
    </g>
  ),
  hornwort: ({ tall }) => (
    <g fill="#5d8f4e">
      <path d={`M0 0 V${-tall}`} stroke="#5d8f4e" strokeWidth="2" />
      {[0.3, 0.5, 0.7, 0.9].map((up) => (
        <ellipse cy={-tall * up} key={up} rx={8 - up * 4} ry="3" />
      ))}
    </g>
  ),
  "red-ludwigia": ({ tall }) => (
    <g>
      {[-4, 4].map((x, stem) => {
        const high = tall * (1 - stem * 0.2);

        return (
          <g key={x}>
            <path d={`M${x} 0 V${-high}`} stroke="#5d8f4e" strokeWidth="1.6" />
            {[0.4, 0.65, 0.9].map((up) => (
              <g fill="#d0705e" key={up}>
                <ellipse cx={x - 4} cy={-high * up} rx="4" ry="2" />
                <ellipse cx={x + 4} cy={-high * up} rx="4" ry="2" />
              </g>
            ))}
          </g>
        );
      })}
    </g>
  ),
  "amazon-sword": ({ tall }) => (
    <g fill="#79b65f">
      {[-50, -25, 0, 25, 50].map((angle) => (
        <ellipse cy={-tall / 2} key={angle} rx="4.5" ry={tall / 2} transform={`rotate(${angle})`} />
      ))}
    </g>
  ),
  "java-fern": ({ tall }) => (
    <g>
      <rect fill="#8b6a4a" height="6" rx="3" width="26" x="-13" y="-5" />
      <g fill="#4f7d4a">
        {[-30, 0, 28].map((angle) => (
          <ellipse
            cy={-tall / 2}
            key={angle}
            rx="4"
            ry={tall / 2}
            transform={`translate(0 -4) rotate(${angle})`}
          />
        ))}
      </g>
    </g>
  ),
  "moss-ball": () => (
    <g>
      <circle cy="-6" fill="#5f8f45" r="6.5" />
      <circle cx="-2" cy="-8" fill="#7fb069" r="1.6" />
      <circle cx="2.5" cy="-4.5" fill="#7fb069" r="1.2" />
    </g>
  ),
  "water-lily": ({ depth }) => (
    <g>
      <path d={`M0 0 V${-depth}`} stroke="#5d8f4e" strokeWidth="1.4" />
      <path
        d={`M0 ${-depth} m-13 0 a13 4 0 1 0 26 0 a13 4 0 0 0 -11 -3.8 l-2 3.8 l-2 -3.8 a13 4 0 0 0 -11 3.8 z`}
        fill="#79ad5e"
      />
      <g fill="#f4b6c2" transform={`translate(4 ${-depth - 3})`}>
        <ellipse rx="2.2" ry="4.5" transform="rotate(-35)" />
        <ellipse rx="2.2" ry="4.5" />
        <ellipse rx="2.2" ry="4.5" transform="rotate(35)" />
        <circle cy="1.5" fill="#f1c96e" r="1.6" />
      </g>
    </g>
  ),
};

/**
 * What grows in an aquarium, on its card, in the same spots as in the
 * meadow: tall plants along the back, bushy ones in the middle, moss balls
 * at the front and lilies floating at the `surface`. Those rooted in the
 * water sway.
 */
export const CardPlants = ({
  kind,
  plants,
  surface,
}: {
  readonly kind: AquariumKind;
  readonly plants: readonly AquaticPlantKind[];
  readonly surface: number;
}) => {
  const small = kind === "fishbowl" ? 0.7 : 1;

  return (
    <g aria-hidden="true">
      {placedPlants(plants).map(({ kind: plant, place, nth }, index) => {
        const across = spots[kind][place];
        const root = rootAt[place];
        const depth = root - surface;
        const Shape = shapes[plant];

        return (
          <g
            data-plant={plant}
            key={index}
            transform={`translate(${across[nth % across.length]} ${root})`}
          >
            <g
              className={place === "back" || place === "middle" ? "tank-view__sway" : undefined}
              style={{ "--sway-delay": `-${index * 0.7}s` } as CSSProperties}
            >
              <Shape
                depth={depth}
                tall={depth * tallness[plant] * (place === "surface" ? 1 : small)}
              />
            </g>
          </g>
        );
      })}
    </g>
  );
};
