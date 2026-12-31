import { memo, useMemo } from "react";

import type { BuildPlan } from "@punktown/crib/ground";

import { viewPlan } from "../building/plan/planView";
import { RoomFloor } from "./RoomFloor/RoomFloor";
import { WallBody } from "./WallBody/WallBody";
import { wallSize } from "./wallGeometry";
import { WallPost } from "./WallPost/WallPost";

type StructuresProps = {
  readonly plan: BuildPlan;
};

/**
 * Walls the household drew by hand, from before building was by the block.
 * Nothing adds to them any more, but they stand until they're taken down.
 */
export const Structures = memo(({ plan }: StructuresProps) => {
  const view = useMemo(() => viewPlan(plan), [plan]);

  return (
    <group name="structures">
      {view.rooms.map((room, layer) => (
        <RoomFloor key={room.id} layer={layer} room={room} />
      ))}
      <group position-y={wallSize.base}>
        {view.walls.map((wall) => (
          <WallBody key={wall.id} view={wall} />
        ))}
        {view.posts.map((post) => (
          <WallPost key={post.id} post={post} />
        ))}
      </group>
    </group>
  );
});
