import { householdScale, isAfloat, type Spot, storeyOf, type Town } from "@punktown/crib/ground";

import type { PlacedCritter } from "../../critters/places/critterPlaces";
import { poolWater } from "../../FurnitureModel/PlayPieces/SwimmingPool";
import { sceneLevels } from "../../sceneLevels";
import { ArrivedAt } from "../ArrivedAt/ArrivedAt";
import { Ripples } from "./Ripples";

/** The moment a still meadow holds its ripples at, for people who ask for less motion. */
const stillMoment = 0.9;

/** Just above the water, so the rings lie on it rather than in it. */
const onTop = 0.01;

type PlayTimeProps = {
  /** Where each critter is going and what it does there, in the household's order. */
  readonly places: readonly PlacedCritter[];
  /** Where every critter is, as each keeps it while it walks. */
  readonly whereabouts: ReadonlyMap<string, Spot>;
  /** What's land, and so who's in the sea. */
  readonly town: Town;
  /** Hold the ripples still, for people who ask for less motion. */
  readonly still: boolean;
};

/**
 * The ripples and splashes of every critter in the water: a swimming pool's,
 * sunken where furniture stands, or the sea's, whatever it's there for. They
 * start once a critter gets to where it's going and stop when it sets off.
 */
export const PlayTime = ({ places, whereabouts, town, still }: PlayTimeProps) => {
  return (
    <group name="play time">
      {places.map((placed) => {
        const inSea =
          placed.furnitureId === null && storeyOf(placed.spot) === 0 && isAfloat(town, placed.spot);

        return placed.pose === "swim" || inSea ? (
          <ArrivedAt
            key={placed.id}
            name={`swimming ${placed.id}`}
            placed={placed}
            whereabouts={whereabouts}
          >
            <group
              position-y={
                (inSea ? sceneLevels.sea : sceneLevels.furniture + poolWater * householdScale) +
                onTop
              }
              scale={householdScale}
            >
              <Ripples heldAt={still ? stillMoment : null} />
            </group>
          </ArrivedAt>
        ) : null;
      })}
    </group>
  );
};
