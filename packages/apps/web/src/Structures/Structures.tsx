import type { WallEvent } from "../building/mode/buildModeState";
import type { PostView, WallView } from "../building/mode/wallViews";
import { wallSize } from "./wallGeometry";
import { WallHitBox } from "./WallHitBox/WallHitBox";
import { WallPanel } from "./WallPanel/WallPanel";
import { WallPost } from "./WallPost/WallPost";

type StructuresProps = {
  walls: readonly WallView[];
  posts: readonly PostView[];
  /** Present only while a tool can act on standing walls. */
  onWallEvent: ((event: WallEvent) => void) | null;
};

/**
 * Everything the household has built, drawn from derived views. It is part of the
 * world in every mode; only its pointer targets depend on the active build tool.
 */
export function Structures({ walls, posts, onWallEvent }: StructuresProps) {
  return (
    <group name="structures" position-y={wallSize.base}>
      {walls.map((view) => (
        <WallPanel key={view.key} view={view} />
      ))}
      {posts.map((post) => (
        <WallPost key={post.key} post={post} />
      ))}
      {onWallEvent !== null &&
        walls.map((view) => <WallHitBox key={view.key} onWallEvent={onWallEvent} view={view} />)}
    </group>
  );
}
