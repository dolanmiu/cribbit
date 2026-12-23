import ReactThreeTestRenderer from "@react-three/test-renderer";
import { cloneElement } from "react";

import type { QueuedTask } from "@cribbit/crib";
import {
  distance,
  emptyPlan,
  type PlacedFurniture,
  type StationKind,
  stations,
  type Vec2,
} from "@cribbit/crib/ground";
import { sampleCrib } from "@cribbit/crib/testing/sampleCrib";
import {
  type AgentActivity,
  type AgentErrand,
  type AgentStatus,
  olderTaskDefaults,
} from "@cribbit/models";

import { critterPlaces } from "../critters/places/critterPlaces";
import { named } from "../sceneQueries.test-utils";
import { MeadowCritters } from "./MeadowCritters";

export const household = sampleCrib().critters;
export const pip = household.find((critter) => critter.name === "Pip");

/** The household with Pip's status and activity changed, as its agent moves it along. */
export const withPip = (status: AgentStatus, activity: AgentActivity | null = null) => {
  return household.map((critter) => (critter === pip ? { ...critter, status, activity } : critter));
};

export const pipSlot = household.findIndex((critter) => critter === pip);

export const spotOf = (status: AgentStatus): Vec2 => {
  return critterPlaces(withPip(status).map((critter) => ({ ...critter, tending: null })))[pipSlot]
    .spot;
};

/** One of Pip's tasks, in the state given. */
export const pipTask = (
  id: string,
  state: QueuedTask["state"],
  order = 0,
  report: string | null = null,
): QueuedTask => {
  return {
    id,
    critterId: "pip",
    title: `Task ${id}`,
    state,
    order,
    updatedAtMs: 0,
    ...olderTaskDefaults,
    report,
  };
};

export const meadowOf = (
  status: AgentStatus,
  tasks: readonly QueuedTask[] = [],
  activity: AgentActivity | null = null,
  furniture: readonly PlacedFurniture[] = [],
  onCritter: ((critterId: string) => void) | null = null,
) => {
  return (
    <MeadowCritters
      clock={sampleCrib().clock}
      critters={withPip(status, activity)}
      furniture={furniture}
      boards={{ layouts: [], cards: [] }}
      sheets={[]}
      tanks={[]}
      plantings={[]}
      hooks={[]}
      chats={[]}
      bubbles={new Map()}
      lifted={null}
      chosen={null}
      onPiece={null}
      onCritter={onCritter}
      plan={emptyPlan}
      tasks={tasks}
    />
  );
};

/** An errand to use a tool at one of the yard's stations, with `seconds` to get there. */
export const errandIn = (yard: StationKind, seconds: number): AgentErrand => {
  const { stand, standFacing } = stations[yard];

  return {
    tool: "Docs: Search",
    yard,
    spot: stand,
    facing: standFacing,
    seconds,
    over: false,
    problem: null,
  };
};

/** The meadow with Pip at work, and off on `errand`. */
export const meadowOn = (
  errand: AgentErrand,
  workingAt: string | null = null,
  furniture: readonly PlacedFurniture[] = [],
) => {
  const meadow = meadowOf("working", [], null, furniture);

  return cloneElement(meadow, {
    critters: withPip("working").map((critter) =>
      critter.id === pip?.id ? { ...critter, errand, workingAt } : critter,
    ),
  });
};

export const createMeadow = async (
  status: AgentStatus,
  tasks: readonly QueuedTask[] = [],
  activity: AgentActivity | null = null,
  furniture: readonly PlacedFurniture[] = [],
) => {
  const renderer = await ReactThreeTestRenderer.create(
    meadowOf(status, tasks, activity, furniture),
  );
  const pipFigure = () =>
    renderer.scene.find(named(`critter ${pip?.id}`)).instance as unknown as {
      position: { x: number; y: number; z: number };
      rotation: { x: number; y: number };
    };
  const whereIsPip = () => {
    const { position } = pipFigure();

    return { x: position.x, z: position.z };
  };

  /** Steps the meadow on a frame at a time, saying how close Pip came to `spot`. */
  const closestTo = async (spot: Vec2, frames: number): Promise<number> => {
    let closest = Infinity;

    for (let frame = 0; frame < frames; frame += 1) {
      await renderer.advanceFrames(1, 0.1);
      closest = Math.min(closest, distance(whereIsPip(), spot));
    }

    return closest;
  };

  return { renderer, whereIsPip, pipFigure, closestTo };
};
