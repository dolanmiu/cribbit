import { useFrame } from "@react-three/fiber";
import { useCallback, useLayoutEffect, useRef } from "react";
import { type InstancedMesh, Object3D } from "three";

import { townColours } from "../../town/look/paints";
import type { Building } from "../../town/raiseTown";
import { usePrefersReducedMotion } from "../../usePrefersReducedMotion";
import type { OpenHouses } from "../openHouses";
import { rotor } from "./rotor";
import { turnOf } from "./wheelMotion";

type WindWheelsProps = {
  readonly buildings: readonly Building[];
  /** What's being looked at in a house: one that's opened up has its roof off, and its wheel along with it. */
  readonly openingOf: OpenHouses["openingOf"];
};

const placed = new Object3D();

/**
 * The wind wheels over the town, all drawn in one go. They're apart from the
 * buildings they stand on because they turn, and a building is only drawn
 * again when something about it changes.
 */
export const WindWheels = ({ buildings, openingOf }: WindWheelsProps) => {
  const mesh = useRef<InstancedMesh>(null);
  /** How long they have been turning, so a change to the town never sets them back. */
  const seconds = useRef(0);
  const still = usePrefersReducedMotion();
  const wheels = buildings.flatMap(({ id, turning }) => turning.map((wheel) => ({ id, ...wheel })));

  const place = useCallback(() => {
    wheels.forEach(({ id, at, size }, index) => {
      placed.position.set(...at);
      placed.rotation.set(turnOf(at, seconds.current), 0, 0);
      placed.scale.setScalar(openingOf(id) === null ? size : 0);
      placed.updateMatrix();
      mesh.current?.setMatrixAt(index, placed.matrix);
    });

    if (mesh.current !== null) {
      mesh.current.instanceMatrix.needsUpdate = true;
    }
  }, [wheels, openingOf]);

  useLayoutEffect(place, [place]);
  useFrame((_, delta) => {
    seconds.current += still ? 0 : delta;
    place();
  });

  return wheels.length === 0 ? null : (
    <instancedMesh
      args={[rotor, undefined, wheels.length]}
      castShadow
      dispose={null}
      frustumCulled={false}
      key={wheels.length}
      name="wind wheels"
      ref={mesh}
    >
      <meshToonMaterial color={townColours.enamel} />
    </instancedMesh>
  );
};
