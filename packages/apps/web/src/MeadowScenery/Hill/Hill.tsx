import { useMemo } from "react";

import { pathLength } from "../../building/geometry/polyline";
import { PatternMaterial } from "../../PatternMaterial/PatternMaterial";
import { useRibbonGeometry } from "../../ribbon/useRibbonGeometry";
import { useSheetGeometry } from "../../useSheetGeometry";
import { type Terrace, terraceEdge, terracesOf } from "../ovals";
import type { hills } from "../sceneryLayout";

/** How thick the wall holding a terrace up is, seen from above as its coping. */
const wallWidth = 0.14;

/** How far a terrace's wall stands over its lawn. */
const kerb = 0.04;

const TerraceStep = ({ terrace, color }: { readonly terrace: Terrace; readonly color: string }) => {
  const path = useMemo(() => terraceEdge(terrace, wallWidth / 2), [terrace]);
  const wall = useRibbonGeometry(
    path,
    [0, pathLength(path)],
    [-0.1, terrace.top + kerb],
    wallWidth,
  );
  const lawn = useSheetGeometry(path);

  return (
    <>
      <mesh castShadow geometry={wall} receiveShadow>
        <PatternMaterial color="#c6b8ad" pattern="brick" />
      </mesh>
      <mesh geometry={lawn} position-y={terrace.top} receiveShadow rotation-x={-Math.PI / 2}>
        <PatternMaterial color={color} pattern="grass" />
      </mesh>
    </>
  );
};

/** A hill as a stack of small lawns, each held up by a wall of pale stone, the way a town terraces one. */
export const Hill = ({ hill }: { readonly hill: (typeof hills)[number] }) => {
  const terraces = useMemo(() => terracesOf(hill), [hill]);

  return (
    <group name="hill">
      {terraces.map((terrace) => (
        <TerraceStep color={hill.color} key={terrace.top} terrace={terrace} />
      ))}
    </group>
  );
};
