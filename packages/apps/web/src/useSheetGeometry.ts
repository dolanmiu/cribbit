import { useEffect, useMemo } from "react";
import { Shape, ShapeGeometry, Vector2 } from "three";

import type { Path } from "./building/geometry/polyline";

/**
 * A flat sheet filling `outline`, for a floor or a lawn of any shape, released
 * when the shape changes. It's drawn in x–y, so lay it flat with a quarter
 * turn back about x, which turns its y into -z.
 */
export const useSheetGeometry = (outline: Path): ShapeGeometry => {
  const geometry = useMemo(
    () => new ShapeGeometry(new Shape(outline.map((point) => new Vector2(point.x, -point.z)))),
    [outline],
  );

  useEffect(() => () => geometry.dispose(), [geometry]);

  return geometry;
};
