import type { PostView } from "../../building/mode/wallViews";
import { wallSize } from "../wallGeometry";
import { WallMaterial } from "../WallMaterial";

type WallPostProps = {
  post: PostView;
};

/**
 * A round post at a corner. Walls meet at 45° and 90°, and a round joint closes
 * the seam at any of those angles without mitring each wall.
 */
export function WallPost({ post }: WallPostProps) {
  const radius = wallSize.thickness * 0.55;

  return (
    <mesh
      castShadow={post.tone === "solid"}
      name={`post ${post.key}`}
      position={[post.point.x, wallSize.height / 2, post.point.z]}
    >
      <cylinderGeometry args={[radius, radius, wallSize.height + 0.02, 12]} />
      <WallMaterial part="wall" tone={post.tone} />
    </mesh>
  );
}
