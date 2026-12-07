import { useMemo } from "react";

import type { Lot } from "../../building/grid/lot";
import { buildLevels } from "../buildLevels";
import { gridLinePositions } from "./gridLines";

type LotGridProps = {
  lot: Lot;
};

/**
 * The buildable lot as a pale pad crossed by grid lines, shown only while building
 * so the meadow stays a meadow the rest of the time.
 */
export function LotGrid({ lot }: LotGridProps) {
  const positions = useMemo(() => gridLinePositions(lot, buildLevels.grid), [lot]);
  const width = lot.maxX - lot.minX;
  const depth = lot.maxZ - lot.minZ;

  return (
    <group name="lot grid">
      <mesh
        position={[lot.minX + width / 2, buildLevels.grid - 0.005, lot.minZ + depth / 2]}
        rotation-x={-Math.PI / 2}
      >
        <planeGeometry args={[width, depth]} />
        <meshBasicMaterial color="#fff9e8" depthWrite={false} opacity={0.28} transparent />
      </mesh>
      <lineSegments>
        <bufferGeometry>
          <bufferAttribute args={[positions, 3]} attach="attributes-position" />
        </bufferGeometry>
        <lineBasicMaterial color="#46604e" opacity={0.4} transparent />
      </lineSegments>
    </group>
  );
}
