import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Mesh, MeshBasicMaterial } from "three";

import { puffAt, puffCount } from "./bathMotion";

/**
 * Soft puffs of steam rising off hot water, each fading in and away as it
 * rises and spreads (`puffAt`). Each puff has a material of its own, so each
 * can fade on its own; they never hide what's behind them from the depth
 * test, so the room shows through the steam.
 */
export const Steam = ({ heldAt }: { readonly heldAt: number | null }) => {
  const puffs = useRef<(Mesh | null)[]>([]);

  useFrame(({ clock }) => {
    const seconds = heldAt ?? clock.elapsedTime;

    puffs.current.forEach((puff, index) => {
      if (puff === null) {
        return;
      }

      const { x, y, z, size, opacity } = puffAt(index, seconds);

      puff.position.set(x, y, z);
      puff.scale.setScalar(size);
      (puff.material as MeshBasicMaterial).opacity = opacity;
    });
  });

  return (
    <group name="steam">
      {Array.from({ length: puffCount }, (_, index) => {
        const { x, y, z, size, opacity } = puffAt(index, heldAt ?? 0);

        return (
          <mesh
            key={index}
            position={[x, y, z]}
            ref={(puff) => {
              puffs.current[index] = puff;
            }}
            scale={size}
          >
            <sphereGeometry args={[1, 10, 8]} />
            <meshBasicMaterial color="#ffffff" depthWrite={false} opacity={opacity} transparent />
          </mesh>
        );
      })}
    </group>
  );
};
