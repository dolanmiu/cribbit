import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import { Color, type InstancedMesh, Object3D } from "three";

import { bubbleAt, type SudsKind, sudsShapes } from "./bathMotion";

/** The pastel tints soap bubbles catch, in turn. */
const tints = ["#ffffff", "#fde4ee", "#ebe3fb", "#dff3f5", "#fff4d6"].map(
  (tint) => new Color(tint),
);

type SudsProps = {
  readonly kind: SudsKind;
  /** The moment to hold, for people who ask for less motion; `null` to move. */
  readonly heldAt: number | null;
};

/**
 * Soap bubbles coming off a critter as it washes, each tinted a little
 * differently, as soap bubbles catch the light: drawn as one instanced mesh,
 * moved every frame from the moment alone (`bubbleAt`).
 */
export const Suds = ({ kind, heldAt }: SudsProps) => {
  const bubbles = useRef<InstancedMesh>(null);
  const place = useMemo(() => new Object3D(), []);
  const { count } = sudsShapes[kind];

  const blowAt = (seconds: number) => {
    const mesh = bubbles.current;

    if (mesh === null) {
      return;
    }

    for (let index = 0; index < count; index += 1) {
      const { x, y, z, size } = bubbleAt(kind, index, seconds);

      place.position.set(x, y, z);
      place.scale.setScalar(size);
      place.updateMatrix();
      mesh.setMatrixAt(index, place.matrix);
    }

    mesh.instanceMatrix.needsUpdate = true;
  };

  useLayoutEffect(() => {
    const mesh = bubbles.current;

    if (mesh === null) {
      return;
    }

    for (let index = 0; index < count; index += 1) {
      mesh.setColorAt(index, tints[index % tints.length]);
    }

    if (mesh.instanceColor !== null) {
      mesh.instanceColor.needsUpdate = true;
    }

    blowAt(heldAt ?? 0);
  });

  useFrame(({ clock }) => blowAt(heldAt ?? clock.elapsedTime));

  return (
    <instancedMesh
      args={[undefined, undefined, count]}
      frustumCulled={false}
      name={`suds ${kind}`}
      ref={bubbles}
    >
      <sphereGeometry args={[1, 10, 8]} />
      <meshToonMaterial color="#ffffff" opacity={0.85} transparent />
    </instancedMesh>
  );
};
