import { useEffect, useMemo } from "react";
import { BufferAttribute, BufferGeometry } from "three";

import type { Path } from "../building/geometry/polyline";
import { type RibbonArrays, ribbonArrays } from "./ribbon";

/**
 * A geometry built from raw buffers, rebuilt only when they change and
 * released when they do, so nothing drawn from script leaks GPU memory.
 */
export const useGeometryOf = (arrays: RibbonArrays): BufferGeometry => {
  const geometry = useMemo(() => {
    const built = new BufferGeometry();

    built.setAttribute("position", new BufferAttribute(arrays.positions, 3));
    built.setAttribute("normal", new BufferAttribute(arrays.normals, 3));
    built.setAttribute("uv", new BufferAttribute(arrays.uvs, 2));
    built.setIndex(arrays.indices);
    built.computeBoundingSphere();

    return built;
  }, [arrays]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  return geometry;
};

/**
 * A ribbon's geometry, rebuilt only when its shape changes, so dragging a wall
 * around redraws no other.
 */
export const useRibbonGeometry = (
  path: Path,
  along: readonly [number, number],
  up: readonly [number, number],
  width: number,
): BufferGeometry => {
  const [from, to] = along;
  const [bottom, top] = up;
  const arrays = useMemo(
    () => ribbonArrays(path, [from, to], [bottom, top], width),
    [path, from, to, bottom, top, width],
  );

  return useGeometryOf(arrays);
};
