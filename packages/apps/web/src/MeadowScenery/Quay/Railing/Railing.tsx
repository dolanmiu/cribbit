import { useLayoutEffect, useRef } from "react";
import { type InstancedMesh, Matrix4 } from "three";

import { directionAlong, pathLength, pointAlong } from "../../../building/geometry/polyline";
import { useRibbonGeometry } from "../../../ribbon/useRibbonGeometry";
import { quay } from "../../sceneryLayout";
import { quayOutline } from "../quayOutline";

const iron = "#2c3a44";

/** Just inside the edge of the path, round the whole quay. */
const line = quayOutline(quay.width - 0.04);
const length = pathLength(line);

const height = 0.42;
const spacing = 0.7;
const posts = Math.round(length / spacing);

/** How high each rail runs along the posts, and how tall it is. */
const rails = [
  { up: [height - 0.03, height] as const, width: 0.045 },
  { up: [height * 0.5, height * 0.5 + 0.02] as const, width: 0.025 },
];

const Rail = ({ up, width }: (typeof rails)[number]) => {
  const geometry = useRibbonGeometry(line, [0, length], up, width);

  return (
    <mesh castShadow geometry={geometry}>
      <meshToonMaterial color={iron} />
    </mesh>
  );
};

/** The iron railing along the quay, its posts drawn all in one go. */
export const Railing = () => {
  const mesh = useRef<InstancedMesh>(null);

  useLayoutEffect(() => {
    const place = new Matrix4();

    for (let post = 0; post < posts; post += 1) {
      const along = (post / posts) * length;
      const at = pointAlong(line, along);
      const way = directionAlong(line, along);

      place.makeRotationY(Math.atan2(way.x, way.z)).setPosition(at.x, height / 2, at.z);
      mesh.current?.setMatrixAt(post, place);
    }

    if (mesh.current !== null) {
      mesh.current.instanceMatrix.needsUpdate = true;
      // Its posts run round the whole island, so it's never wholly out of sight.
      mesh.current.frustumCulled = false;
    }
  }, []);

  return (
    <group name="railing">
      {rails.map((rail) => (
        <Rail key={rail.width} {...rail} />
      ))}
      <instancedMesh args={[undefined, undefined, posts]} castShadow ref={mesh}>
        <boxGeometry args={[0.035, height, 0.035]} />
        <meshToonMaterial color={iron} />
      </instancedMesh>
    </group>
  );
};
