import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Mesh, MeshBasicMaterial } from "three";

import { householdScale } from "@punktown/crib/ground";

/* The tray's own dots: Almanac's `--bad`, `--chart-1` and `--card`. */
const red = "#b52d24";
const blue = "#2b62c4";
const white = "#ffffff";

/** Why a critter has come to you, which its cue says. */
export type CueReason = "needs you" | "work to look over";

/**
 * How each reason looks: an agent waiting on you wears the tray's blocked
 * dot, red and breathing, and work to look over the "To look over" chip's
 * blue, holding still, since nothing is stuck while it waits.
 */
const cues: Readonly<Record<CueReason, { readonly color: string; readonly breathes: boolean }>> = {
  "needs you": { color: red, breathes: true },
  "work to look over": { color: blue, breathes: false },
};

/** The tray's blocked dot breathes on a 2.4s loop, and this one keeps time with it. */
const breathEvery = 2.4;
const dotRadius = 0.085;
const ringRadius = 0.12;
/** How far the halo spreads past the ring at the top of a breath, as the tray's does. */
const haloSpread = 0.08;

/**
 * A status dot floating over a critter that has come to you: the tray's
 * "needs you" dot over one waiting on someone, a red dot ringed in
 * white, breathing a faint halo; or a still blue one over one
 * bringing finished work to look over. Basic materials draw each sphere as a
 * flat disc from any side, and it skips the depth test, so it reads like the
 * tray's dot and nothing hides it. It keeps its own size however small a
 * critter is, since it has to be seen from right across the village.
 */
export const NeedsYouCue = ({
  height,
  still,
  reason = "needs you",
}: {
  readonly height: number;
  readonly still: boolean;
  readonly reason?: CueReason;
}) => {
  const { color, breathes } = cues[reason];
  const halo = useRef<Mesh>(null);
  const clock = useRef(0);

  useFrame((_, delta) => {
    const mesh = halo.current;

    if (mesh === null) {
      return;
    }

    clock.current += delta;

    const breath =
      still || !breathes ? 0 : (1 - Math.cos((clock.current / breathEvery) * 2 * Math.PI)) / 2;

    mesh.scale.setScalar(1 + (haloSpread / ringRadius) * breath);
    (mesh.material as MeshBasicMaterial).opacity = 0.22 * breath;
  });

  return (
    <group name={reason} position={[0, height, 0]} scale={1 / householdScale}>
      <mesh ref={halo} renderOrder={10}>
        <sphereGeometry args={[ringRadius, 16, 12]} />
        <meshBasicMaterial color={color} depthTest={false} fog={false} opacity={0} transparent />
      </mesh>
      <mesh renderOrder={11}>
        <sphereGeometry args={[ringRadius, 16, 12]} />
        <meshBasicMaterial color={white} depthTest={false} fog={false} transparent />
      </mesh>
      <mesh renderOrder={12}>
        <sphereGeometry args={[dotRadius, 16, 12]} />
        <meshBasicMaterial color={color} depthTest={false} fog={false} transparent />
      </mesh>
    </group>
  );
};
