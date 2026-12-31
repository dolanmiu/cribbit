import { useEffect, useMemo } from "react";
import { BufferAttribute, BufferGeometry, DoubleSide } from "three";

import type { Path } from "@punktown/crib/ground";
import type { Paint } from "@punktown/models";

import type { Ghost } from "../../building/tools/buildView";
import { ghostLooks } from "../../ghostLooks";
import { sceneInk } from "../../sceneInk";
import { paintLooks } from "../../town/look/paints";

/** How far outside the block its ghost is drawn, so it never fights with the block's own walls. */
const proud = 0.03;

type GhostBlockProps = { readonly ghost: Ghost; readonly paint: Paint };

/** The outline a little larger all round. */
const grown = (outline: Path): Path => {
  const middle = {
    x: outline.reduce((sum, { x }) => sum + x, 0) / outline.length,
    z: outline.reduce((sum, { z }) => sum + z, 0) / outline.length,
  };

  return outline.map(({ x, z }) => {
    const away = Math.hypot(x - middle.x, z - middle.z);
    const by = 1 + proud / away;

    return { x: middle.x + (x - middle.x) * by, z: middle.z + (z - middle.z) * by };
  });
};

/** The faces and the edges of an upright block. */
const geometriesOf = ({ outline, low, high }: Ghost) => {
  const corners = grown(outline);
  const count = corners.length;
  const positions = new Float32Array([
    ...corners.flatMap(({ x, z }) => [x, low, z]),
    ...corners.flatMap(({ x, z }) => [x, high + proud, z]),
  ]);
  const position = new BufferAttribute(positions, 3);
  const faces = new BufferGeometry();
  const edges = new BufferGeometry();
  const round = corners.map((_, corner) => [corner, (corner + 1) % count] as const);

  faces.setAttribute("position", position);
  faces.setIndex([
    ...round.flatMap(([a, b]) => [a, b, b + count, a, b + count, a + count]),
    ...corners.slice(2).flatMap((_, step) => [count, count + step + 1, count + step + 2]),
  ]);
  edges.setAttribute("position", position);
  edges.setIndex(round.flatMap(([a, b]) => [a, b, a + count, b + count, a, a + count]));

  return { faces, edges };
};

/**
 * What a click would do, before it's done: a glassy block where one would go,
 * in the paint it would be, or round what would be taken away, in terracotta.
 */
export const GhostBlock = ({ ghost, paint }: GhostBlockProps) => {
  const { faces, edges } = useMemo(() => geometriesOf(ghost), [ghost]);

  useEffect(
    () => () => {
      faces.dispose();
      edges.dispose();
    },
    [faces, edges],
  );

  const colour =
    ghost.doing === "removing"
      ? ghostLooks.blocked.colour
      : ghost.doing === "painting" || ghost.low >= 0.2 || ghost.high > 0.2
        ? paintLooks[paint].wall
        : "#fff9e8";

  return (
    <group name={`ghost ${ghost.doing}`}>
      <mesh geometry={faces} renderOrder={2}>
        <meshBasicMaterial
          color={colour}
          depthWrite={false}
          opacity={ghost.doing === "removing" ? 0.55 : 0.5}
          side={DoubleSide}
          transparent
        />
      </mesh>
      <lineSegments geometry={edges} renderOrder={3}>
        <lineBasicMaterial color={sceneInk} opacity={0.85} transparent />
      </lineSegments>
    </group>
  );
};
