import ReactThreeTestRenderer from "@react-three/test-renderer";
import { cloneElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { distance, isAfloat, seatAt, standAt } from "@punktown/crib/ground";
import { island } from "@punktown/crib/testing/sampleTown";

import { named, namedLike } from "../sceneQueries.test-utils";
import {
  createMeadow,
  household,
  meadowOf,
  pip,
  pipSlot,
  pipTask,
  spotOf,
  yard,
} from "./MeadowCritters.test-utils";

const outTray = yard.outTray!;
const taskBoard = yard.taskBoard!;

/** Where Pip works. */
const pipDesk = yard.desks[pipSlot].spot;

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

  it("gives a critter at a writing desk a notebook where the others have a laptop", async () => {
    const { renderer } = await createMeadow("working");
    const laptops = () => renderer.scene.findAll(named("laptop"));

    expect(laptops()).toHaveLength(household.length);

    await renderer.update(
      cloneElement(meadowOf("working"), {
        briefs: [
          {
            critterId: "pip",
            prompt: "Look after the calendar.",
            workstation: "writing-desk" as const,
            writtenBy: "sam",
          },
        ],
      }),
    );

    expect(laptops()).toHaveLength(household.length - 1);
    expect(
      renderer.scene.find(named(`desk ${pipSlot}`)).findAll(named("writing things")),
    ).toHaveLength(1);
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
    expect(whereIsPip()).toEqual(pipDesk);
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

    expect(isAfloat(island.town, whereIsPip())).toBe(false);
    expect(distance(whereIsPip(), standAt(outTray, pipSlot))).toBeGreaterThan(0.5);
  });

  it("takes the next task's card down from the board before settling at its desk", async () => {
    const { renderer, whereIsPip, closestTo } = await createMeadow("working", [
      pipTask("a", "active"),
      pipTask("b", "queued", 1),
    ]);

    await renderer.update(meadowOf("working", [pipTask("a", "done"), pipTask("b", "active", 1)]));

    expect(await closestTo(standAt(outTray, pipSlot), 80)).toBeLessThan(0.05);
    expect(await closestTo(standAt(taskBoard, pipSlot), 200)).toBeLessThan(0.05);

    await renderer.advanceFrames(200, 0.1);

    expect(whereIsPip().x).toBeCloseTo(pipDesk.x);
    expect(whereIsPip().z).toBeCloseTo(pipDesk.z);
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
    expect({ x: position.x, z: position.z }).toEqual(seatAt(yard.breaks.hunger!, 0).at);
    expect(renderer.scene.findAll(named("picnic table"))).toHaveLength(1);
  });

  it("stops at its desk to ponder while its agent thinks", async () => {
    const { renderer, whereIsPip, pipFigure } = await createMeadow("working", [], "writing");

    await renderer.advanceFrames(10, 0.1);

    expect(pipFigure().rotation.x).toBeCloseTo(0);

    await renderer.update(meadowOf("working", [], "thinking"));
    await renderer.advanceFrames(10, 0.1);

    expect(whereIsPip()).toEqual(pipDesk);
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
  it("gives a critter a margin to press, only where pressing it does anything", async () => {
    const marginsWith = async (onCritter: ((critterId: string) => void) | null) => {
      const renderer = await ReactThreeTestRenderer.create(
        meadowOf("working", [], null, [], onCritter),
      );

      return renderer.scene.find(named("critter pip")).findAll(named("press area"));
    };

    expect(await marginsWith(vi.fn())).toHaveLength(1);
    expect(await marginsWith(null)).toHaveLength(0);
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
