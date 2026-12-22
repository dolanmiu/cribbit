import ReactThreeTestRenderer from "@react-three/test-renderer";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { QueuedTask } from "@cribbit/crib";
import { sampleCrib } from "@cribbit/crib/testing/sampleCrib";
import { type AgentActivity, type AgentStatus, olderTaskDefaults } from "@cribbit/models";

import { distance, type Vec2 } from "../building/geometry/vec2";
import { meadowLot } from "../building/lot/meadowLot";
import { emptyPlan } from "../building/plan/buildPlan";
import { critterPlaces } from "../critters/places/critterPlaces";
import { furnishedHome } from "../critters/places/furnishedHome";
import { needSeat } from "../critters/places/needSpots";
import { stations } from "../critters/places/stations";
import { deskSpot, outTray, standAt, taskBoard } from "../critters/places/workYard";
import type { PlacedFurniture } from "../furniture/footprint";
import { named, namedLike } from "../sceneQueries.test-utils";
import { MeadowCritters } from "./MeadowCritters";

const household = sampleCrib().critters;
const pip = household.find((critter) => critter.name === "Pip");

/** The household with Pip's status and activity changed, as its agent moves it along. */
const withPip = (status: AgentStatus, activity: AgentActivity | null = null) => {
  return household.map((critter) => (critter === pip ? { ...critter, status, activity } : critter));
};

const pipSlot = household.findIndex((critter) => critter === pip);

const spotOf = (status: AgentStatus): Vec2 => {
  return critterPlaces(withPip(status).map((critter) => ({ ...critter, tending: null })))[pipSlot]
    .spot;
};

/** One of Pip's tasks, in the state given. */
const pipTask = (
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

const meadowOf = (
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

const createMeadow = async (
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

const preferLessMotion = () => {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("MeadowCritters", () => {
  it("gives each critter its species' figure and a desk of its own", async () => {
    const { renderer } = await createMeadow("working");

    expect(renderer.scene.findAll(namedLike("critter "))).toHaveLength(household.length);
    expect(renderer.scene.findAll(namedLike("desk "))).toHaveLength(household.length);
    expect(
      ["frog", "rabbit", "bear"].map((kind) => renderer.scene.findAll(named(kind)).length),
    ).toEqual([1, 1, 1]);
  });

  it("floats the needs-you dot over each critter waiting on you, and only those", async () => {
    const { renderer } = await createMeadow("working");

    expect(renderer.scene.findAll(named("needs you"))).toHaveLength(1);

    await renderer.update(meadowOf("blocked"));

    expect(renderer.scene.findAll(named("needs you"))).toHaveLength(2);
  });

  it("brings finished work to you once it's done, with a dot of its own", async () => {
    const { renderer } = await createMeadow("working", [pipTask("t1", "done", 0, "Fixed it.")]);

    expect(renderer.scene.findAll(named("work to look over"))).toHaveLength(0);

    await renderer.update(meadowOf("complete", [pipTask("t1", "done", 0, "Fixed it.")]));

    expect(renderer.scene.findAll(named("work to look over"))).toHaveLength(1);

    await renderer.update(meadowOf("complete", [pipTask("t1", "done")]));

    expect(renderer.scene.findAll(named("work to look over"))).toHaveLength(0);
  });

  it("starts out where each critter belongs, without walking there", async () => {
    const { renderer, whereIsPip } = await createMeadow("working");

    await renderer.advanceFrames(1, 0.016);

    expect(whereIsPip()).toEqual(spotOf("working"));
    expect(whereIsPip()).toEqual(deskSpot(pipSlot));
  });

  it("pins a card on the board for each waiting task, and stacks them on their critter's desk", async () => {
    const { renderer } = await createMeadow("working", [
      pipTask("a", "active"),
      pipTask("b", "queued", 1),
      pipTask("c", "queued", 2),
      { ...pipTask("d", "queued"), critterId: null },
      pipTask("e", "done"),
    ]);
    const board = renderer.scene.find(named("task board"));
    const desk = renderer.scene.find(named(`desk ${pipSlot}`));
    const tray = renderer.scene.find(named("out tray"));

    expect(board.findAll(named("card"))).toHaveLength(3);
    expect(desk.findAll(named("sheet"))).toHaveLength(2);
    expect(tray.findAll(named("sheet"))).toHaveLength(1);
  });

  it("hands finished work in at the out-tray on the way to rest", async () => {
    const { renderer, whereIsPip, closestTo } = await createMeadow("working", [
      pipTask("a", "active"),
    ]);

    await renderer.update(meadowOf("complete", [pipTask("a", "done")]));

    expect(await closestTo(standAt(outTray, pipSlot), 80)).toBeLessThan(0.05);

    await renderer.advanceFrames(150, 0.1);

    expect(whereIsPip().z).toBeGreaterThanOrEqual(meadowLot.minZ);
    expect(distance(whereIsPip(), standAt(outTray, pipSlot))).toBeGreaterThan(0.5);
  });

  it("takes the next task's card down from the board before settling at its desk", async () => {
    const { renderer, whereIsPip, closestTo } = await createMeadow("working", [
      pipTask("a", "active"),
      pipTask("b", "queued", 1),
    ]);

    await renderer.update(meadowOf("working", [pipTask("a", "done"), pipTask("b", "active", 1)]));

    expect(await closestTo(standAt(outTray, pipSlot), 80)).toBeLessThan(0.05);
    expect(await closestTo(standAt(taskBoard, pipSlot), 120)).toBeLessThan(0.05);

    await renderer.advanceFrames(100, 0.1);

    expect(whereIsPip().x).toBeCloseTo(deskSpot(pipSlot).x);
    expect(whereIsPip().z).toBeCloseTo(deskSpot(pipSlot).z);
  });

  it("drops its calls and comes straight to you when it needs you", async () => {
    const { renderer, closestTo } = await createMeadow("working", [pipTask("a", "active")]);

    await renderer.update(meadowOf("blocked", [pipTask("a", "done"), pipTask("b", "blocked")]));

    expect(await closestTo(standAt(outTray, pipSlot), 120)).toBeGreaterThan(1);
  });

  it("sends a critter on a break to see to its need, at the spot for it", async () => {
    const { renderer } = await createMeadow("working");
    const bramble = household.find((critter) => critter.name === "Bramble");
    const { position } = renderer.scene.find(named(`critter ${bramble?.id}`))
      .instance as unknown as {
      position: { x: number; z: number };
    };

    expect(bramble?.needs.tending).toBe("hunger");
    expect({ x: position.x, z: position.z }).toEqual(needSeat("hunger", 0).at);
    expect(renderer.scene.findAll(named("picnic table"))).toHaveLength(1);
  });

  it("walks a critter to the bookshelf while its agent reads, and shows the shelf in use", async () => {
    const { renderer, whereIsPip } = await createMeadow("working");

    expect(renderer.scene.findAll(named("book out"))).toHaveLength(0);

    await renderer.update(meadowOf("working", [], "reading"));
    await renderer.advanceFrames(120, 0.1);

    expect(distance(whereIsPip(), standAt(stations.reading, 0))).toBeLessThan(0.01);
    expect(renderer.scene.findAll(named("book out"))).toHaveLength(1);
  });

  it("reads at a bookshelf the household built, and shows that one in use", async () => {
    const shelf: PlacedFurniture = { id: "f1", kind: "bookshelf", at: { x: 0, z: 5 }, rotation: 0 };
    const { renderer, whereIsPip } = await createMeadow("working", [], "reading", [shelf]);

    await renderer.advanceFrames(150, 0.1);

    expect(distance(whereIsPip(), furnishedHome([shelf], emptyPlan).seats[0].at)).toBeLessThan(
      0.01,
    );
    expect(renderer.scene.find(named("furniture f1")).findAll(named("book out"))).toHaveLength(1);
    expect(renderer.scene.find(named("stations")).findAll(named("book out"))).toHaveLength(0);
  });

  it("climbs into an armchair the household built to think", async () => {
    const chair: PlacedFurniture = { id: "f1", kind: "armchair", at: { x: 0, z: 5 }, rotation: 0 };
    const { renderer, whereIsPip, pipFigure } = await createMeadow("working", [], "thinking", [
      chair,
    ]);

    await renderer.advanceFrames(150, 0.1);

    expect(distance(whereIsPip(), furnishedHome([chair], emptyPlan).seats[0].at)).toBeLessThan(
      0.01,
    );
    expect(pipFigure().position.y).toBeGreaterThan(0.15);
  });

  it("shows each station in use while someone's there", async () => {
    const { renderer } = await createMeadow("working");
    const inUse = ["open drawer", "lamp lit", "flag up"];

    expect(inUse.flatMap((name) => renderer.scene.findAll(named(name)))).toHaveLength(0);

    for (const [activity, sign] of [
      ["searching", "open drawer"],
      ["running", "lamp lit"],
      ["fetching", "flag up"],
    ] as const) {
      await renderer.update(meadowOf("working", [], activity));

      expect(renderer.scene.findAll(named(sign))).toHaveLength(1);
    }
  });

  it("stops at its desk to ponder while its agent thinks", async () => {
    const { renderer, whereIsPip, pipFigure } = await createMeadow("working", [], "writing");

    await renderer.advanceFrames(10, 0.1);

    expect(pipFigure().rotation.x).toBeCloseTo(0);

    await renderer.update(meadowOf("working", [], "thinking"));
    await renderer.advanceFrames(10, 0.1);

    expect(whereIsPip()).toEqual(deskSpot(pipSlot));
    expect(pipFigure().rotation.x).toBeLessThan(-0.1);
  });

  it("turns to look at you when you point at it", async () => {
    const { renderer, pipFigure, whereIsPip } = await createMeadow("working");

    await renderer.fireEvent(renderer.scene.find(named(`critter ${pip?.id}`)), "onPointerOver", {
      stopPropagation: () => {},
    });
    await renderer.advanceFrames(20, 0.1);

    // The test renderer's camera stands 5 back from the middle.
    const { x, z } = whereIsPip();

    expect(pipFigure().rotation.y).toBeCloseTo(Math.atan2(0 - x, 5 - z));
  });

  it("walks a critter over to you when it needs you, a step at a time", async () => {
    const { renderer, whereIsPip } = await createMeadow("working");
    const desk = spotOf("working");
    const you = spotOf("blocked");

    await renderer.update(meadowOf("blocked"));
    await renderer.advanceFrames(5, 0.1);

    const partWay = whereIsPip();

    expect(partWay).not.toEqual(desk);
    expect(partWay).not.toEqual(you);

    await renderer.advanceFrames(100, 0.1);

    expect(whereIsPip().x).toBeCloseTo(you.x);
    expect(whereIsPip().z).toBeCloseTo(you.z);
  });

  it("moves a critter straight there for people who ask for less motion", async () => {
    preferLessMotion();

    const { renderer, whereIsPip } = await createMeadow("working");

    await renderer.update(meadowOf("complete", [pipTask("a", "done")]));
    await renderer.advanceFrames(1, 0.016);

    expect(whereIsPip()).toEqual(spotOf("complete"));
  });
  it("opens a critter's card when it is clicked, where clicking it does anything", async () => {
    const onCritter = vi.fn();
    const renderer = await ReactThreeTestRenderer.create(
      meadowOf("blocked", [], null, [], onCritter),
    );
    const click = { delta: 0, stopPropagation: () => {} };

    await renderer.fireEvent(renderer.scene.find(named("critter pip")), "onClick", click);
    await renderer.fireEvent(renderer.scene.find(named("critter pip")), "onClick", {
      ...click,
      // Slid this far, it was the view being turned.
      delta: 60,
    });

    expect(onCritter.mock.calls).toEqual([["pip"]]);

    await renderer.update(meadowOf("blocked"));

    expect(renderer.scene.find(named("critter pip")).props.onClick).toBeUndefined();
  });
});
