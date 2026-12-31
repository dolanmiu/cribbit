import { householdScale } from "@punktown/crib/ground";

import { furnitureColours } from "../../FurnitureModel/palette";
import type { Flower } from "../../garden/garden";
import { pressHandlers } from "../../pressHandlers";
import { sceneInk } from "../../sceneInk";

type TaskFlowerProps = {
  readonly flower: Flower;
  /** Whether its card is open, which rings it on the soil. */
  readonly chosen: boolean;
  /** Opens its card, in Live; `null` where clicking it does nothing. */
  readonly onFlower: ((taskId: string) => void) | null;
};

/** How high the bed's soil comes. */
const soil = 0.1;

/** How far a click can miss the flower and still pick it, since a flower is small. */
const reach = 0.2;

/**
 * One finished task in bloom, as the meadow's own flowers are drawn, standing
 * a little shorter in the bed. A flower whose agent left a keepsake carries a
 * paper tag on a stake beside it, so the bed shows at a glance which work
 * links back to something in the world.
 */
export const TaskFlower = ({ flower, chosen, onFlower }: TaskFlowerProps) => {
  const keeps = flower.keepsakes.length > 0;

  return (
    <group
      name={`flower ${flower.taskId}`}
      position={[flower.at.x, soil, flower.at.z]}
      {...pressHandlers(onFlower === null ? null : () => onFlower(flower.taskId))}
    >
      <group scale={householdScale}>
        <mesh position-y={0.18}>
          <cylinderGeometry args={[0.024, 0.032, 0.36, 5]} />
          <meshToonMaterial color="#6e9a76" />
        </mesh>
        <mesh position-y={0.38}>
          <sphereGeometry args={[0.15, 8, 6]} />
          <meshToonMaterial color={flower.petals} />
        </mesh>
        {keeps && (
          <group name="keepsake tag" position={[0.17, 0, 0.08]}>
            <mesh position-y={0.15}>
              <cylinderGeometry args={[0.012, 0.012, 0.3, 4]} />
              <meshToonMaterial color={furnitureColours.darkWood} />
            </mesh>
            <mesh position-y={0.28} rotation-y={Math.PI / 4}>
              <boxGeometry args={[0.17, 0.12, 0.02]} />
              <meshToonMaterial color={furnitureColours.paper} />
            </mesh>
          </group>
        )}
        {chosen && (
          <mesh name="chosen ring" position-y={0.005} rotation-x={-Math.PI / 2}>
            <ringGeometry args={[0.2, 0.25, 32]} />
            <meshBasicMaterial color={sceneInk} />
          </mesh>
        )}
      </group>
      <mesh position-y={0.2} visible={onFlower !== null}>
        <cylinderGeometry args={[reach, reach, 0.4, 8]} />
        <meshBasicMaterial depthWrite={false} opacity={0} transparent />
      </mesh>
    </group>
  );
};
