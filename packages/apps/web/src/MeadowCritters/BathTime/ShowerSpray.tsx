import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import { type InstancedMesh, Object3D } from "three";

import { dropAt, dropCount, dropStreak } from "./bathMotion";

type ShowerSprayProps = {
  /** How far the water falls, from the head to the tray. */
  readonly fall: number;
  readonly heldAt: number | null;
};

/**
 * The water falling from a shower head, as streaks fanning out from it to
 * the tray (`dropAt`), drawn as one instanced mesh hung from the head.
 */
export const ShowerSpray = ({ fall, heldAt }: ShowerSprayProps) => {
  const drops = useRef<InstancedMesh>(null);
  const place = useMemo(() => new Object3D(), []);

  const fallAt = (seconds: number) => {
    const mesh = drops.current;

    if (mesh === null) {
      return;
    }

    for (let index = 0; index < dropCount; index += 1) {
      const { x, y, z } = dropAt(index, seconds, fall);

      place.position.set(x, y - dropStreak / 2, z);
      place.updateMatrix();
      mesh.setMatrixAt(index, place.matrix);
    }

    mesh.instanceMatrix.needsUpdate = true;
  };

  useLayoutEffect(() => fallAt(heldAt ?? 0));
  useFrame(({ clock }) => fallAt(heldAt ?? clock.elapsedTime));

  return (
    <instancedMesh
      args={[undefined, undefined, dropCount]}
      frustumCulled={false}
      name="shower spray"
      ref={drops}
    >
      <cylinderGeometry args={[0.007, 0.007, dropStreak, 4]} />
      <meshBasicMaterial color="#e4f5f7" depthWrite={false} opacity={0.75} transparent />
    </instancedMesh>
  );
};
