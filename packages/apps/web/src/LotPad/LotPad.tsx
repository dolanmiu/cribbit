import { useMemo } from "react";

import type { Lot } from "../building/lot/lot";
import { sceneLevels } from "../sceneLevels";

type LotPadProps = {
  lot: Lot;
};

/** The lot's corners in order, for its outline. */
const outlinePositions = (lot: Lot, y: number): Float32Array => {
  return new Float32Array(
    [
      [lot.minX, y, lot.minZ],
      [lot.maxX, y, lot.minZ],
      [lot.maxX, y, lot.maxZ],
      [lot.minX, y, lot.maxZ],
    ].flat(),
  );
};

/**
 * The buildable lot as a pale pad with a fine outline, shown while building or furnishing.
 * There is no grid: walls go wherever they are drawn, and the pad only says
 * where building may happen.
 */
export const LotPad = ({ lot }: LotPadProps) => {
  const outline = useMemo(() => outlinePositions(lot, sceneLevels.pad + 0.002), [lot]);
  const width = lot.maxX - lot.minX;
  const depth = lot.maxZ - lot.minZ;

  return (
    <group name="lot pad">
      <mesh
        position={[lot.minX + width / 2, sceneLevels.pad, lot.minZ + depth / 2]}
        rotation-x={-Math.PI / 2}
      >
        <planeGeometry args={[width, depth]} />
        <meshBasicMaterial color="#fff9e8" depthWrite={false} opacity={0.32} transparent />
      </mesh>
      <lineLoop>
        <bufferGeometry>
          <bufferAttribute args={[outline, 3]} attach="attributes-position" />
        </bufferGeometry>
        <lineBasicMaterial color="#46604e" opacity={0.55} transparent />
      </lineLoop>
    </group>
  );
};
