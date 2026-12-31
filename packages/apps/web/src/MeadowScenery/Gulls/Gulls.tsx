import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import type { Group } from "three";

import type { Town } from "@punktown/crib/ground";

import { sceneLevels } from "../../sceneLevels";
import { usePrefersReducedMotion } from "../../usePrefersReducedMotion";
import { Gull } from "./Gull/Gull";
import { gullSpots } from "./gullSpots";

/** How deep a gull sits in the water, and how far it rides up and down on it. */
const float = { sunk: 0.05, bob: 0.03 } as const;

type GullsProps = { readonly town: Town };

/** The gulls about the town, bobbing on the water or stood along the quays. */
export const Gulls = ({ town }: GullsProps) => {
  const spots = useMemo(() => gullSpots(town), [town]);
  const water = useRef<Group>(null);
  const still = usePrefersReducedMotion();

  useFrame(({ clock: { elapsedTime } }) => {
    water.current?.children.forEach((gull, index) => {
      gull.position.y = still ? 0 : Math.sin(elapsedTime * 1.3 + index * 2.1) * float.bob;
    });
  });

  const settled = (afloat: boolean) =>
    spots
      .filter((spot) => spot.afloat === afloat)
      .map(({ id, at, facing }) => <Gull facing={facing} key={id} position={[at.x, 0, at.z]} />);

  return (
    <>
      <group position-y={sceneLevels.sea - float.sunk} ref={water}>
        {settled(true)}
      </group>
      <group position-y={sceneLevels.quay}>{settled(false)}</group>
    </>
  );
};
