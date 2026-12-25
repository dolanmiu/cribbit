import { useFrame } from "@react-three/fiber";
import { useCallback, useLayoutEffect, useRef } from "react";
import { type InstancedMesh, Matrix4 } from "three";

import { mixed } from "../../town/look/paints";
import type { Building } from "../../town/raiseTown";
import { usePrefersReducedMotion } from "../../usePrefersReducedMotion";
import type { OpenHouses } from "../openHouses";
import { puffOver, puffsEach } from "./smokeMotion";

type ChimneySmokeProps = {
  readonly buildings: readonly Building[];
  /** What's being looked at in a house: one that's opened up has its chimneys off along with its roof. */
  readonly openingOf: OpenHouses["openingOf"];
  /** How dark it is, from 0 by day to 1 at night: smoke is only as bright as the sky it's in. */
  readonly darkness: number;
};

/** Smoke with the sun on it, and by moonlight. */
const smoke = { byDay: "#fbf6ec", byNight: "#7f92b4" } as const;

const placed = new Matrix4();

/**
 * Smoke from every chimney with a fire under it, so a town looks lived in from
 * a long way off. All the puffs are drawn in one go. They're left out of the
 * depth the ink is drawn from, so smoke has no outline.
 */
export const ChimneySmoke = ({ buildings, openingOf, darkness }: ChimneySmokeProps) => {
  const mesh = useRef<InstancedMesh>(null);
  const still = usePrefersReducedMotion();
  const puffs = buildings.flatMap(({ id, smoking }) =>
    smoking.flatMap((from) =>
      Array.from({ length: puffsEach }, (_, index) => ({ id, from, index })),
    ),
  );

  const drift = useCallback(
    (seconds: number) => {
      puffs.forEach(({ id, from, index }, place) => {
        const { at, size } = puffOver(from, index, seconds);
        const shown = openingOf(id) === null ? size : 0;

        placed.makeScale(shown, shown, shown).setPosition(...at);
        mesh.current?.setMatrixAt(place, placed);
      });

      if (mesh.current !== null) {
        mesh.current.instanceMatrix.needsUpdate = true;
      }
    },
    [puffs, openingOf],
  );

  useLayoutEffect(() => drift(0), [drift]);
  useFrame(({ clock }) => drift(still ? 0 : clock.elapsedTime));

  return puffs.length === 0 ? null : (
    <instancedMesh
      args={[undefined, undefined, puffs.length]}
      frustumCulled={false}
      key={puffs.length}
      name="smoke"
      ref={mesh}
    >
      <icosahedronGeometry args={[1, 2]} />
      <meshBasicMaterial
        color={mixed(smoke.byDay, smoke.byNight, darkness)}
        depthWrite={false}
        transparent
      />
    </instancedMesh>
  );
};
