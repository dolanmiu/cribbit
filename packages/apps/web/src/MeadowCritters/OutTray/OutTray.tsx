import { householdScale, type YardFitting } from "@punktown/crib/ground";

import { PaperStack } from "../PaperStack/PaperStack";

type OutTrayProps = {
  readonly place: YardFitting;
  readonly finished: number;
};

/**
 * The out-tray on its little table, where critters hand in
 * finished work: a sheet in the tray for each task the household has done,
 * so the pile grows as the work gets done.
 */
export const OutTray = ({ place, finished }: OutTrayProps) => {
  return (
    <group
      name="out tray"
      position={[place.at.x, -0.03, place.at.z]}
      rotation-y={place.facing}
      scale={householdScale}
    >
      <mesh castShadow position={[0, 0.5, 0]} receiveShadow>
        <cylinderGeometry args={[0.26, 0.26, 0.05, 14]} />
        <meshToonMaterial color="#d4a47c" />
      </mesh>
      <mesh castShadow position={[0, 0.25, 0]}>
        <cylinderGeometry args={[0.04, 0.06, 0.5, 6]} />
        <meshToonMaterial color="#a97c5a" />
      </mesh>
      <mesh position={[0, 0.56, 0]}>
        <boxGeometry args={[0.3, 0.06, 0.24]} />
        <meshToonMaterial color="#86b57f" />
      </mesh>
      <PaperStack position={[0, 0.56, 0]} sheets={finished} />
    </group>
  );
};
