import { memo, useEffect, useMemo } from "react";
import { BufferAttribute, BufferGeometry } from "three";

import { isDry, meadowGrid, sideEnds, sides, type Town, type Vec2 } from "@punktown/crib/ground";

import { sceneInk } from "../../sceneInk";
import { sceneLevels } from "../../sceneLevels";

type Line = readonly [Vec2, Vec2];

/** Every line between plots, once each: on dry land, and out at sea. */
const linesOf = (town: Town): { readonly dry: readonly Line[]; readonly wet: readonly Line[] } => {
  const lines = meadowGrid.plots.flatMap(({ id, beside }) =>
    sides
      .filter((side) => {
        const next = beside[side];

        return next === null || id < next;
      })
      .map((side) => {
        const next = beside[side];

        return {
          line: sideEnds(meadowGrid, id, side),
          dry: isDry(town, id) && (next === null || isDry(town, next)),
          wet: !isDry(town, id) && (next === null || !isDry(town, next)),
        };
      }),
  );

  return {
    dry: lines.filter(({ dry }) => dry).map(({ line }) => line),
    wet: lines.filter(({ wet }) => wet).map(({ line }) => line),
  };
};

const useLines = (lines: readonly Line[]): BufferGeometry => {
  const geometry = useMemo(() => {
    const made = new BufferGeometry();

    made.setAttribute(
      "position",
      new BufferAttribute(
        new Float32Array(lines.flatMap(([a, b]) => [a.x, 0, a.z, b.x, 0, b.z])),
        3,
      ),
    );

    return made;
  }, [lines]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  return geometry;
};

/**
 * The lie of the plots, faint over the land and the sea, so it shows where a
 * click could go before there's anything to click on.
 */
export const PlotLines = memo(({ town }: { readonly town: Town }) => {
  const lines = useMemo(() => linesOf(town), [town]);
  const dry = useLines(lines.dry);
  const wet = useLines(lines.wet);

  return (
    <group name="plot lines">
      <lineSegments geometry={dry} position-y={sceneLevels.marker}>
        <lineBasicMaterial color={sceneInk} depthWrite={false} opacity={0.16} transparent />
      </lineSegments>
      <lineSegments geometry={wet} position-y={sceneLevels.sea + 0.05}>
        <lineBasicMaterial color="#ffffff" depthWrite={false} opacity={0.5} transparent />
      </lineSegments>
    </group>
  );
});
