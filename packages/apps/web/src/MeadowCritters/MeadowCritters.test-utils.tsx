import ReactThreeTestRenderer from "@react-three/test-renderer";
import { cloneElement } from "react";

import type { QueuedTask } from "@punktown/crib";
import {
  distance,
  type PlacedFurniture,
  type StationKind,
  type Vec2,
  type Yard,
  yardOf,
} from "@punktown/crib/ground";
import { sampleCrib } from "@punktown/crib/testing/sampleCrib";
import { island } from "@punktown/crib/testing/sampleTown";
import {
  type AgentActivity,
  type AgentErrand,
  type AgentStatus,
  olderTaskDefaults,
} from "@punktown/models";

import { critterPlaces } from "../critters/places/critterPlaces";
import { named } from "../sceneQueries.test-utils";
import { MeadowCritters } from "./MeadowCritters";

export const household = sampleCrib().critters;
/** Where the household's things are on an island of their own, round any furniture out. */
export const yardWith = (furniture: readonly PlacedFurniture[] = []): Yard =>
  yardOf(island, furniture, household.length);

export const yard = yardWith();

export const pip = household.find((critter) => critter.name === "Pip");

/** The household with Pip's status and activity changed, as its agent moves it along. */
export const withPip = (status: AgentStatus, activity: AgentActivity | null = null) => {
  return household.map((critter) => (critter === pip ? { ...critter, status, activity } : critter));
};

export const pipSlot = household.findIndex((critter) => critter === pip);

export const spotOf = (status: AgentStatus): Vec2 => {
  const placed = critterPlaces(
    withPip(status).map((critter) => ({ ...critter, tending: null })),
    yard,
  );

  return placed[pipSlot].spot;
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
      built={island}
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
      tasks={tasks}
      yard={yardWith(furniture)}
    />
  );
};

/** An errand to use a tool at one of the yard's stations, with `seconds` to get there. */
export const errandIn = (station: StationKind, seconds: number): AgentErrand => {
  const { stand, standFacing } = yard.stations[station]!;

  return {
    tool: "Docs: Search",
    yard: station,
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

  /** Steps the meadow on a frame at a time until Pip's at `spot`, or it has had long enough, saying how close it came. */
  const closestTo = async (spot: Vec2, frames: number): Promise<number> => {
    let closest = Infinity;

    for (let frame = 0; frame < frames && closest >= 0.05; frame += 1) {
      await renderer.advanceFrames(1, 0.1);
      closest = Math.min(closest, distance(whereIsPip(), spot));
    }

    return closest;
  };

  return { renderer, whereIsPip, pipFigure, closestTo };
};
