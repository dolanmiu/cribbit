import type { PostView } from "../../building/mode/planViews";
import { wallSize } from "../wallGeometry";
import { WallMaterial } from "../WallMaterial";

type WallPostProps = {
  post: PostView;
};

/**
 * A round post at a joint. Walls meet at any angle, and a round joint closes the
 * seam at every one of them without mitring each wall.
 */
export const WallPost = ({ post }: WallPostProps) => {
  const radius = wallSize.thickness * 0.55;

  return (
    <mesh
      castShadow={post.tone === "solid"}
      name={`post ${post.id}`}
      position={[post.at.x, wallSize.height / 2, post.at.z]}
    >
      <cylinderGeometry args={[radius, radius, wallSize.height + 0.02, 16]} />
      <WallMaterial part="wall" tone={post.tone} />
    </mesh>
  );
};
