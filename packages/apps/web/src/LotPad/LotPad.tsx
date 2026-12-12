import { useEffect, useMemo } from "react";
import { BufferGeometry, LineDashedMaterial, LineLoop, Vector3 } from "three";

import { fixtureEdge } from "../building/lot/fixtures";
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

const leaf = "#46604e";

/**
 * A dashed ring round each of the lot's fixtures, which walls stop at and
 * furniture keeps off. Dashes need each line's running length, so the rings
 * are made whole here rather than as JSX.
 */
const useFixtureRings = (lot: Lot): LineLoop[] => {
  const rings = useMemo(() => {
    const material = new LineDashedMaterial({
      color: leaf,
      dashSize: 0.16,
      gapSize: 0.12,
      opacity: 0.6,
      transparent: true,
    });

    return lot.fixtures.map((fixture) => {
      const points = fixtureEdge(fixture).map(
        ({ x, z }) => new Vector3(x, sceneLevels.pad + 0.004, z),
      );
      const ring = new LineLoop(new BufferGeometry().setFromPoints(points), material);

      ring.name = `${fixture.name} kept clear`;
      ring.computeLineDistances();

      return ring;
    });
  }, [lot]);

  useEffect(
    () => () => {
      for (const ring of rings) {
        ring.geometry.dispose();
      }

      (rings[0]?.material as LineDashedMaterial | undefined)?.dispose();
    },
    [rings],
  );

  return rings;
};

/**
 * The buildable lot as a pale pad with a fine outline, shown while building or
 * furnishing, with a dashed ring round each of the meadow's own things.
 * There is no grid: walls go wherever they are drawn, and the pad only says
 * where building may happen.
 */
export const LotPad = ({ lot }: LotPadProps) => {
  const outline = useMemo(() => outlinePositions(lot, sceneLevels.pad + 0.002), [lot]);
  const rings = useFixtureRings(lot);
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
        <lineBasicMaterial color={leaf} opacity={0.55} transparent />
      </lineLoop>
      {rings.map((ring) => (
        <primitive key={ring.uuid} object={ring} />
      ))}
    </group>
  );
};
