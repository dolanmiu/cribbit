import { useFrame } from "@react-three/fiber";
import { useRef, useState } from "react";
import type { Group } from "three";

import type { CritterSpecies } from "@cribbit/models";

import type { Vec2 } from "../../building/geometry/vec2";
import { findPath } from "../../building/navigation/findPath";
import type { NavBlocker } from "../../building/navigation/navBlockers";
import type { PlacedCritter } from "../../critters/places/critterPlaces";
import { meadowGrounds } from "../../critters/walking/meadowGrounds";
import { idleLift, strideAt, turnToward } from "../../critters/walking/walking";
import { CritterFigure } from "./CritterFigure/CritterFigure";
import { figureHeights } from "./CritterFigure/figureHeights";
import { NeedsYouCue } from "./NeedsYouCue/NeedsYouCue";

/** The height of the grass, where a critter's feet rest. */
const ground = -0.03;

/** How far above a critter's head its "needs you" dot floats. */
const cueGap = 0.3;

/** The way a critter is walking, and when it set off by its own clock. */
type Walk = {
  readonly path: readonly Vec2[];
  readonly setOff: number;
  readonly to: Vec2;
};

function standingAt(spot: Vec2): Walk {
  return { path: [spot], setOff: 0, to: spot };
}

type WalkingCritterProps = {
  readonly species: CritterSpecies;
  readonly placed: PlacedCritter;
  /** Everything it walks around: walls, the cottage and the desks. */
  readonly blockers: readonly NavBlocker[];
  /** Skip walking and bobbing, for people who ask for less motion. */
  readonly still: boolean;
};

/**
 * One critter, which walks to wherever its status sends it, around any walls,
 * and then shows what it's doing there, with the tray's "needs you" dot over
 * its head while it waits on someone. Somewhere walled off with no door it
 * walks straight to, rather than vanish and reappear. It moves in `useFrame` from refs, so
 * walking never re-renders React. It keeps its own clock from frame times, so
 * it starts out standing wherever it belongs when the meadow opens, and a
 * walk always starts from wherever it has got to, even halfway along another.
 */
export function WalkingCritter({ species, placed, blockers, still }: WalkingCritterProps) {
  const body = useRef<Group>(null);
  const clock = useRef(0);
  const walk = useRef<Walk>(standingAt(placed.spot));
  const [start] = useState(placed);

  useFrame((_, delta) => {
    const group = body.current;
    const { spot } = placed;

    if (group === null) {
      return;
    }

    clock.current += delta;

    const now = clock.current;

    if (walk.current.to.x !== spot.x || walk.current.to.z !== spot.z) {
      const from = strideAt(walk.current.path, now - walk.current.setOff).at;
      walk.current = still
        ? standingAt(spot)
        : {
            path: findPath(blockers, meadowGrounds, from, spot) ?? [from, spot],
            setOff: now,
            to: spot,
          };
    }

    const stride = strideAt(walk.current.path, now - walk.current.setOff);
    const facing = stride.arrived ? placed.facing : stride.facing;
    const lift = still ? 0 : stride.arrived ? idleLift(placed.place, now) : stride.lift;

    group.position.set(stride.at.x, ground + lift, stride.at.z);
    group.rotation.y = still ? facing : turnToward(group.rotation.y, facing, delta);
  });

  return (
    <group
      name={`critter ${placed.id}`}
      position={[start.spot.x, ground, start.spot.z]}
      ref={body}
      rotation-y={start.facing}
    >
      <CritterFigure species={species} />
      {placed.place === "you" && (
        <NeedsYouCue height={figureHeights[species] + cueGap} still={still} />
      )}
    </group>
  );
}
