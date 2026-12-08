import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Mesh, MeshBasicMaterial } from "three";

const terracotta = "#b4756b";
const warmPaper = "#fff9e8";

/** The tray's blocked dot breathes on a 2.4s loop, and this one keeps time with it. */
const breathEvery = 2.4;
const dotRadius = 0.085;
const ringRadius = 0.12;
/** How far the halo spreads past the ring at the top of a breath, as the tray's does. */
const haloSpread = 0.08;

/**
 * The tray's "needs you" status dot, floating over a critter that is waiting
 * on someone: a terracotta dot ringed in warm paper, breathing a faint halo.
 * Basic materials draw each sphere as a flat disc from any side, and it skips
 * the depth test, so it reads like the tray's dot and nothing hides it.
 */
export const NeedsYouCue = ({
  height,
  still,
}: {
  readonly height: number;
  readonly still: boolean;
}) => {
  const halo = useRef<Mesh>(null);
  const clock = useRef(0);

  useFrame((_, delta) => {
    const mesh = halo.current;

    if (mesh === null) {
      return;
    }

    clock.current += delta;

    const breath = still ? 0 : (1 - Math.cos((clock.current / breathEvery) * 2 * Math.PI)) / 2;

    mesh.scale.setScalar(1 + (haloSpread / ringRadius) * breath);
    (mesh.material as MeshBasicMaterial).opacity = 0.22 * breath;
  });

  return (
    <group name="needs you" position={[0, height, 0]}>
      <mesh ref={halo} renderOrder={10}>
        <sphereGeometry args={[ringRadius, 16, 12]} />
        <meshBasicMaterial
          color={terracotta}
          depthTest={false}
          fog={false}
          opacity={0}
          transparent
        />
      </mesh>
      <mesh renderOrder={11}>
        <sphereGeometry args={[ringRadius, 16, 12]} />
        <meshBasicMaterial color={warmPaper} depthTest={false} fog={false} transparent />
      </mesh>
      <mesh renderOrder={12}>
        <sphereGeometry args={[dotRadius, 16, 12]} />
        <meshBasicMaterial color={terracotta} depthTest={false} fog={false} transparent />
      </mesh>
    </group>
  );
};
