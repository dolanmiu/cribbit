import { furnitureSpecs, hookNumber } from "@cribbit/crib";

import { Paint } from "../Paint";
import { furnitureColours as colours } from "../palette";

/** Where the plant's leaves sit, and how each leans, so it looks grown rather than placed. */
const leaves: readonly (readonly [number, number, number])[] = [
  [0, 0, 0],
  [2.1, 0.5, -0.05],
  [4.2, 0.45, -0.08],
  [1, 0.55, -0.12],
  [3.2, 0.5, -0.1],
  [5.3, 0.55, -0.06],
];

/** How a plant wired up to something is growing, from how well that is going. */
type Growth = "wilting" | "growing" | "flowering";

const growthOf = (level: number | null): Growth => {
  if (level === null) {
    return "growing";
  }

  return level < 40 ? "wilting" : level >= 80 ? "flowering" : "growing";
};

/** Where the flowers sit on a plant that's flowering. */
const flowers: readonly (readonly [number, number, number])[] = [
  [0.05, 0.66, 0.04],
  [-0.08, 0.6, -0.03],
  [0.03, 0.58, -0.09],
];

/**
 * A leafy plant in a terracotta pot. Wired up to how something is going, it
 * wilts, its leaves drooping and yellowing, while that goes badly, and
 * flowers while it goes well.
 */
export const PottedPlant = ({ shows }: { readonly shows: Readonly<Record<string, string>> }) => {
  const { width } = furnitureSpecs["potted-plant"];
  const growth = growthOf(hookNumber(shows.health ?? ""));
  const droop = growth === "wilting" ? 0.6 : 0;

  return (
    <group name={`potted plant ${growth}`}>
      <mesh castShadow position={[0, 0.13, 0]} receiveShadow>
        <cylinderGeometry args={[width / 2 - 0.04, width / 2 - 0.09, 0.26, 12]} />
        <Paint color={colours.terracotta} />
      </mesh>
      {leaves.map(([turn, lean, drop]) => (
        <mesh
          castShadow
          key={turn}
          position={[
            Math.sin(turn) * (lean + droop) * 0.18,
            0.42 + drop - droop * 0.08,
            Math.cos(turn) * (lean + droop) * 0.18,
          ]}
          rotation={[Math.cos(turn) * (lean + droop), 0, -Math.sin(turn) * (lean + droop)]}
          scale={[0.7, 1, 0.7]}
        >
          <coneGeometry args={[0.09, 0.36, 6]} />
          <Paint
            color={
              growth === "wilting"
                ? turn % 2 < 1
                  ? colours.butter
                  : colours.wood
                : turn % 2 < 1
                  ? colours.sage
                  : colours.leaf
            }
          />
        </mesh>
      ))}
      {growth === "flowering" &&
        flowers.map(([x, y, z], index) => (
          <mesh key={index} position={[x, y, z]}>
            <sphereGeometry args={[0.045, 8, 6]} />
            <Paint color={index === 1 ? colours.butter : colours.pink} />
          </mesh>
        ))}
    </group>
  );
};

/** A round lilac rug with a paper ring, laid flat, that critters walk over. */
export const Rug = () => {
  const { width, depth } = furnitureSpecs.rug;

  return (
    <group name="rug">
      <mesh
        position={[0, 0.012, 0]}
        receiveShadow
        rotation-x={-Math.PI / 2}
        scale={[width / 2, depth / 2, 1]}
      >
        <circleGeometry args={[1, 32]} />
        <Paint color={colours.lilac} />
      </mesh>
      <mesh position={[0, 0.014, 0]} rotation-x={-Math.PI / 2} scale={[width / 2, depth / 2, 1]}>
        <ringGeometry args={[0.62, 0.7, 32]} />
        <Paint color={colours.paper} />
      </mesh>
    </group>
  );
};
