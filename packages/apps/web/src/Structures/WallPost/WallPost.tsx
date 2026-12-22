import type { PostView } from "../../building/mode/planViews";
import { trimSize, wallSize } from "../wallGeometry";
import { partDepths } from "../wallLook";
import { WallMaterial } from "../WallMaterial";

type WallPostProps = {
  post: PostView;
};

/** The bands of trim a joint carries round it, where the walls' own footing and coping meet. */
const bands = [
  { part: "footing", from: 0, to: trimSize.footing },
  { part: "coping", from: wallSize.height, to: wallSize.height + trimSize.coping },
] as const;

/**
 * A round post at a joint. Walls meet at any angle, and a round joint closes the
 * seam at every one of them without mitring each wall. Its trim is round too, so
 * the footing and coping carry on past the corner.
 */
export const WallPost = ({ post }: WallPostProps) => {
  const { height, thickness } = wallSize;
  const radius = thickness * 0.5;

  return (
    <group position={[post.at.x, 0, post.at.z]}>
      <mesh
        castShadow={post.tone === "solid"}
        name={`post ${post.id}`}
        position={[0, height / 2, 0]}
      >
        <cylinderGeometry args={[radius, radius, height, 16]} />
        <WallMaterial house={post.house} part="wall" tone={post.tone} />
      </mesh>
      {post.tone === "solid" &&
        bands.map(({ part, from, to }) => (
          <mesh key={part} name={part} position={[0, (from + to) / 2, 0]}>
            <cylinderGeometry
              args={[radius * partDepths[part], radius * partDepths[part], to - from, 16]}
            />
            <WallMaterial house={null} part={part} tone="solid" />
          </mesh>
        ))}
    </group>
  );
};
