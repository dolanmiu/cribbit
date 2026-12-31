import { useFrame } from "@react-three/fiber";
import { type ReactNode, useRef } from "react";
import type { Group } from "three";

import { householdScale, onStorey, type PlacedFurniture, storeyOf } from "@punktown/crib/ground";

import { pressHandlers } from "../../pressHandlers";
import { useFloorsInView } from "../../TownHouses/floorsInView";
import { heightAt } from "../whereabouts";

type StandingProps = {
  readonly piece: PlacedFurniture;
  readonly onPress: (() => void) | null;
  readonly children: ReactNode;
};

/**
 * A piece of furniture where it stands, on the floor it's on. It's there to be
 * seen and pressed only while that floor is, or it would hang in the air over
 * the rooms below.
 */
export const Standing = ({ piece, onPress, children }: StandingProps) => {
  const group = useRef<Group>(null);
  const { isShown, isInReach } = useFloorsInView();
  const at = onStorey(piece.at, storeyOf(piece));

  useFrame(() => {
    if (group.current !== null) {
      group.current.visible = isShown(at);
    }
  });

  return (
    <group
      name={`furniture ${piece.id}`}
      position={[at.x, heightAt(at), at.z]}
      ref={group}
      rotation-y={piece.rotation}
      scale={householdScale}
      {...pressHandlers(onPress, () => isInReach(at))}
    >
      {children}
    </group>
  );
};
