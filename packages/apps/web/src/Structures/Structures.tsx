import type { PlanPointerEvent } from "../building/mode/buildModeState";
import type { PlanView } from "../building/mode/planViews";
import { RoomFloor } from "./RoomFloor/RoomFloor";
import { WallBody } from "./WallBody/WallBody";
import { wallSize } from "./wallGeometry";
import { WallHitArea } from "./WallHitArea/WallHitArea";
import { WallPost } from "./WallPost/WallPost";

type StructuresProps = {
  view: PlanView;
  /** Present only while building, when standing walls report the pointer. */
  onPointer: ((event: PlanPointerEvent) => void) | null;
};

/**
 * Everything the household has built, drawn from derived views. It is part of the
 * world in every mode; only its pointer targets depend on build mode. Walls still
 * being drawn are never targets, or the pointer would land on the wall it draws.
 */
export const Structures = ({ view, onPointer }: StructuresProps) => {
  return (
    <group name="structures">
      {view.rooms.map((room, layer) => (
        <RoomFloor key={room.id} layer={layer} room={room} />
      ))}
      <group position-y={wallSize.base}>
        {[...view.walls, ...view.drafts].map((wall) => (
          <WallBody key={wall.id} view={wall} />
        ))}
        {view.posts.map((post) => (
          <WallPost key={post.id} post={post} />
        ))}
        {onPointer !== null &&
          view.walls.map((wall) => <WallHitArea key={wall.id} onPointer={onPointer} view={wall} />)}
      </group>
    </group>
  );
};
