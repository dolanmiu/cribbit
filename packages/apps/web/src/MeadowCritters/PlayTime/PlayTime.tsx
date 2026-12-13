import type { Vec2 } from "../../building/geometry/vec2";
import type { PlacedCritter } from "../../critters/places/critterPlaces";
import { poolWater } from "../../FurnitureModel/PlayPieces/SwimmingPool";
import { sceneLevels } from "../../sceneLevels";
import { ArrivedAt } from "../ArrivedAt/ArrivedAt";
import { Ripples } from "./Ripples";
import { pondSurfaceAt } from "./swimMotion";

/** The moment a still meadow holds its ripples at, for people who ask for less motion. */
const stillMoment = 0.9;

/** Just above the water, so the rings lie on it rather than in it. */
const onTop = 0.01;

type PlayTimeProps = {
  /** Where each critter is going and what it does there, in the household's order. */
  readonly places: readonly PlacedCritter[];
  /** Where every critter is, as each keeps it while it walks. */
  readonly whereabouts: ReadonlyMap<string, Vec2>;
  /** Hold the ripples still, for people who ask for less motion. */
  readonly still: boolean;
};

/**
 * The ripples and splashes of every critter swimming, in a swimming pool or
 * the pond. They lie on the water where the critter swims: the sunken pool's,
 * standing where furniture does, or the pond's, which is drawn as a low dome. They start once a
 * critter is in and stop when it gets out.
 */
export const PlayTime = ({ places, whereabouts, still }: PlayTimeProps) => {
  return (
    <group name="play time">
      {places.map((placed) =>
        placed.pose === "swim" ? (
          <ArrivedAt
            key={placed.id}
            name={`swimming ${placed.id}`}
            placed={placed}
            whereabouts={whereabouts}
          >
            <group
              position-y={
                (placed.furnitureId === null
                  ? pondSurfaceAt(placed.spot.x, placed.spot.z)
                  : sceneLevels.furniture + poolWater) + onTop
              }
            >
              <Ripples heldAt={still ? stillMoment : null} />
            </group>
          </ArrivedAt>
        ) : null,
      )}
    </group>
  );
};
