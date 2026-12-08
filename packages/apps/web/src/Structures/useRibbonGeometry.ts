import { useEffect, useMemo } from "react";
import { BufferAttribute, BufferGeometry } from "three";

import type { Path } from "../building/geometry/polyline";
import { ribbonArrays } from "./ribbon";

/**
 * A ribbon's geometry, rebuilt only when its shape changes and released when it
 * does, so dragging a wall around never leaks GPU buffers.
 */
export const useRibbonGeometry = (
  path: Path,
  along: readonly [number, number],
  up: readonly [number, number],
  width: number,
): BufferGeometry => {
  const [from, to] = along;
  const [bottom, top] = up;
  const geometry = useMemo(() => {
    const arrays = ribbonArrays(path, [from, to], [bottom, top], width);
    const built = new BufferGeometry();

    built.setAttribute("position", new BufferAttribute(arrays.positions, 3));
    built.setAttribute("normal", new BufferAttribute(arrays.normals, 3));
    built.setIndex(arrays.indices);
    built.computeBoundingSphere();

    return built;
  }, [path, from, to, bottom, top, width]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  return geometry;
};
