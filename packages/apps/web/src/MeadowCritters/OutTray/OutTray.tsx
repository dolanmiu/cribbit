import { outTray } from "../../critters/places/workYard";
import { PaperStack } from "../PaperStack/PaperStack";

/**
 * The out-tray on its little table by the garden, where critters hand in
 * finished work: a sheet in the tray for each task the household has done,
 * so the pile grows as the work gets done.
 */
export const OutTray = ({ finished }: { readonly finished: number }) => {
  return (
    <group
      name="out tray"
      position={[outTray.at.x, -0.03, outTray.at.z]}
      rotation-y={outTray.facing}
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
