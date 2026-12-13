import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Mesh, MeshBasicMaterial } from "three";

import { dropAt, rippleAt, ripples, splashes } from "./swimMotion";

/** The water's foam, which ripples and splashes are drawn in. */
const foam = "#ffffff";

/**
 * Rings of ripples spreading out round a swimmer on the water, and drops of
 * a splash thrown up as it paddles (`rippleAt`, `dropAt`). Each ring has a
 * material of its own, so each can fade on its own.
 */
export const Ripples = ({ heldAt }: { readonly heldAt: number | null }) => {
  const rings = useRef<(Mesh | null)[]>([]);
  const drops = useRef<(Mesh | null)[]>([]);

  useFrame(({ clock }) => {
    const seconds = heldAt ?? clock.elapsedTime;

    rings.current.forEach((ring, index) => {
      if (ring !== null) {
        const { radius, opacity } = rippleAt(index, seconds);

        ring.scale.setScalar(radius);
        (ring.material as MeshBasicMaterial).opacity = opacity;
      }
    });
    drops.current.forEach((drop, index) => {
      if (drop !== null) {
        const { x, y, z, size } = dropAt(index, seconds);

        drop.position.set(x, y, z);
        drop.scale.setScalar(size);
      }
    });
  });

  return (
    <group name="ripples">
      {Array.from({ length: ripples.count }, (_, index) => {
        const { radius, opacity } = rippleAt(index, heldAt ?? 0);

        return (
          <mesh
            key={`ring ${index}`}
            ref={(ring) => {
              rings.current[index] = ring;
            }}
            rotation-x={-Math.PI / 2}
            scale={radius}
          >
            <ringGeometry args={[0.82, 1, 32]} />
            <meshBasicMaterial color={foam} depthWrite={false} opacity={opacity} transparent />
          </mesh>
        );
      })}
      {Array.from({ length: splashes.count }, (_, index) => (
        <mesh
          key={`drop ${index}`}
          ref={(drop) => {
            drops.current[index] = drop;
          }}
          scale={0}
        >
          <sphereGeometry args={[1, 6, 4]} />
          <meshBasicMaterial color={foam} />
        </mesh>
      ))}
    </group>
  );
};
