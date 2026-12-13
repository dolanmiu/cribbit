import { useFrame } from "@react-three/fiber";
import { type ReactNode, useRef } from "react";
import type { Group } from "three";

import { distance, type Vec2 } from "../../building/geometry/vec2";
import type { PlacedCritter } from "../../critters/places/critterPlaces";

/** How near where it's going a critter has to be for what it does there to start showing. */
const arrivedWithin = 0.15;

type ArrivedAtProps = {
  readonly name: string;
  readonly placed: PlacedCritter;
  /** Where every critter is, as each keeps it while it walks. */
  readonly whereabouts: ReadonlyMap<string, Vec2>;
  readonly children: ReactNode;
};

/**
 * What a critter does somewhere, such as the suds of its wash or the ripples
 * of its swim, standing where the critter does, turned the way it faces, and
 * shown only once it has got there, not while it walks over.
 */
export const ArrivedAt = ({ name, placed, whereabouts, children }: ArrivedAtProps) => {
  const group = useRef<Group>(null);

  useFrame(() => {
    const at = whereabouts.get(placed.id);

    if (group.current !== null) {
      group.current.visible = at !== undefined && distance(at, placed.spot) < arrivedWithin;
    }
  });

  return (
    <group
      name={name}
      position={[placed.spot.x, 0, placed.spot.z]}
      ref={group}
      rotation-y={placed.facing}
      visible={false}
    >
      {children}
    </group>
  );
};
