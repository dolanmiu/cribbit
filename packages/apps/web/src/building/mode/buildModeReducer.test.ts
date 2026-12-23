import { describe, expect, it } from "vitest";

import { emptyPlan } from "@cribbit/crib/ground";

import { wallSize } from "../../Structures/wallGeometry";
import { built, fitted, p, wallBetween, wallEnds } from "../planFixtures.test-utils";
import { idleCursor } from "./buildModeState";
import {
  dragAlong,
  move,
  pondLot,
  press,
  release,
  run,
  stateWith,
} from "./modeFixtures.test-utils";

const wallPlan = built([p(1, 2), p(5, 2)]);
const wall = wallBetween(wallPlan, p(1, 2), p(5, 2));
const otherPlan = built([p(1, 2), p(5, 2)], [p(1, 5), p(5, 5)]);
const other = wallBetween(otherPlan, p(1, 5), p(5, 5));
const otherFirst = wallBetween(otherPlan, p(1, 2), p(5, 2));

describe("drawing walls", () => {
  const drawing = stateWith(emptyPlan, "wall");

  it("stops a wall at the meadow's own things, and builds none from inside them", () => {
    const byThePond = { ...drawing, lot: pondLot };
    const gap = wallSize.thickness / 2 + 0.05;

    expect(wallEnds(run(byThePond, ...dragAlong(p(1, 1), p(7, 1))).plan)).toEqual([
      `1,1 → ${+(3 - gap).toFixed(3)},1`,
    ]);
    expect(wallEnds(run(byThePond, ...dragAlong(p(1, 1), p(7, 1), true)).plan)).toEqual([
      `1,1 → ${+(3 - gap).toFixed(3)},1`,
    ]);
    expect(wallEnds(run(byThePond, ...dragAlong(p(4, 1), p(4, 5))).plan)).toEqual([]);
    expect(wallEnds(run(byThePond, ...dragAlong(p(1, 4), p(7, 4))).plan)).toEqual(["1,4 → 7,4"]);
  });

  it("builds a dragged wall on release and rests the cursor where it ended", () => {
    const after = run(drawing, ...dragAlong(p(1, 1), p(4, 1)));

    expect(wallEnds(after.plan)).toEqual(["1,1 → 4,1"]);
    expect(after.cursor).toEqual({
      kind: "hover",
      pointer: { at: p(4, 1), wall: null, shiftKey: false },
    });
  });

  it("keeps a point only once the pointer has really moved", () => {
    const started = run(drawing, press(p(1, 1)));

    expect(run(started, move(p(1.02, 1)))).toBe(started);
    expect(run(started, move(p(1.02, 1), null, true)).cursor).toMatchObject({ straight: true });
  });

  it("holds a drag on the lot and through the pointer leaving", () => {
    const drag = run(drawing, press(p(-3, 1)), move(p(2, -1)), { type: "pointerLeave" });

    expect(drag.cursor).toEqual({ kind: "stroke", points: [p(0, 1), p(2, 0)], straight: false });
  });

  it("drops a drag on cancel and builds nothing from a click", () => {
    expect(run(drawing, press(p(1, 1)), move(p(3, 1)), { type: "cancel" })).toMatchObject({
      cursor: idleCursor,
      plan: emptyPlan,
    });
    expect(run(drawing, press(p(1, 1)), release).plan).toBe(emptyPlan);
  });

  it("follows the pointer while resting and forgets it when it leaves", () => {
    const resting = run(drawing, move(p(2, 2)));

    expect(resting.cursor.kind).toBe("hover");
    expect(run(resting, { type: "pointerLeave" }).cursor).toBe(idleCursor);
    expect(run(resting, release)).toBe(resting);
    expect(run(drawing, release)).toBe(drawing);
  });
});

describe("fitting doors and windows", () => {
  const fitting = stateWith(wallPlan, "door");

  it("fits a door where the wall is pressed and keeps it in hand to slide", () => {
    const held = run(fitting, press(p(2, 2), wall));
    const slid = run(held, move(p(3.5, 2.3), wall), release);

    expect(held.cursor).toEqual({ kind: "slide", opening: "o4", at: p(2, 2) });
    expect(held.plan.openings.o4.offset).toBe(1);
    expect(slid.plan.openings.o4.offset).toBe(2.5);
    expect(slid.cursor).toBe(idleCursor);
  });

  it("picks up a fitting already there instead of fitting another", () => {
    const withDoor = stateWith(fitted(wallPlan, wall, "door", 1), "window");
    const held = run(withDoor, press(p(2.1, 2), wall));

    expect(held.cursor).toEqual({ kind: "slide", opening: "o4", at: p(2.1, 2) });
    expect(held.plan).toBe(withDoor.plan);
  });

  it("fits nothing on a wall with no room, on bare ground or on a wall that is gone", () => {
    const stub = built([p(1, 1), p(1.5, 1)]);
    const short = stateWith(stub, "door");

    expect(run(short, press(p(1.2, 1), wallBetween(stub, p(1, 1), p(1.5, 1)))).plan).toBe(stub);
    expect(run(fitting, press(p(2, 3)))).toBe(fitting);
    expect(run(fitting, press(p(2, 2), "gone"))).toBe(fitting);
  });

  it("rests only over walls", () => {
    const over = run(fitting, move(p(2, 2), wall));

    expect(over.cursor.kind).toBe("hover");
    expect(run(over, move(p(2, 3))).cursor).toBe(idleCursor);
    expect(run(fitting, move(p(2, 3)))).toBe(fitting);
  });
});

describe("removing", () => {
  const removing = stateWith(otherPlan, "remove");

  it("sweeps away every wall the drag passes over", () => {
    const sweep = run(
      removing,
      press(p(2, 2), otherFirst),
      move(p(2, 3)),
      move(p(2, 2), otherFirst),
    );

    expect(run(sweep, move(p(2, 5), other))).not.toBe(sweep);
    expect(run(sweep, move(p(2, 3)))).toBe(sweep);
    expect(run(sweep, move(p(2, 5), other), move(p(3, 5), other), release).plan.walls).toEqual({});
  });

  it("takes out only the fitting when pressed on one", () => {
    const withWindow = stateWith(fitted(otherPlan, otherFirst, "window", 1), "remove");
    const after = run(withWindow, press(p(2, 2), otherFirst), release);

    expect(after.plan.openings).toEqual({});
    expect(Object.keys(after.plan.walls)).toHaveLength(2);
  });

  it("does nothing when pressed on bare ground", () => {
    expect(run(removing, press(p(2, 3)))).toBe(removing);
  });
});

describe("switching tools", () => {
  it("drops whatever the pointer was doing", () => {
    const drawing = run(stateWith(emptyPlan, "wall"), press(p(1, 1)), move(p(3, 1)));

    expect(run(drawing, { type: "selectTool", tool: "door" })).toMatchObject({
      tool: "door",
      cursor: idleCursor,
    });
    expect(run(stateWith(emptyPlan, "door"), { type: "pointerLeave" }).cursor).toBe(idleCursor);
  });
});

describe("taking the stored plan", () => {
  const changed = (plan: typeof emptyPlan) => ({ type: "planChanged", plan }) as const;

  it("records each change for the stored plan, numbered so none is sent twice", () => {
    const drawn = run(stateWith(emptyPlan, "wall"), ...dragAlong(p(1, 1), p(4, 1)));
    const again = run(drawn, ...dragAlong(p(1, 3), p(4, 3)));

    expect(drawn.edit).toMatchObject({ serial: 1, action: { type: "buildWalls" } });
    expect(again.edit?.serial).toBe(2);
    expect(run(drawn, press(p(2, 6)), release).edit).toBe(drawn.edit);
  });

  it("carries on a gesture over what still stands", () => {
    const sliding = run(stateWith(wallPlan, "door"), press(p(2, 2), wall));
    const resting = run(stateWith(wallPlan, "door"), move(p(2, 2), wall));

    expect(run(sliding, changed(sliding.plan)).cursor).toBe(sliding.cursor);
    expect(run(resting, changed(wallPlan)).cursor).toBe(resting.cursor);
    expect(run(stateWith(wallPlan, "wall"), changed(emptyPlan)).plan).toBe(emptyPlan);
  });

  it("lets go of whatever someone else took away meanwhile", () => {
    const sliding = run(stateWith(wallPlan, "door"), press(p(2, 2), wall));
    const resting = run(stateWith(wallPlan, "door"), move(p(2, 2), wall));
    const erasing = run(stateWith(wallPlan, "remove"), press(p(2, 2), wall));

    expect(run(sliding, changed(wallPlan)).cursor).toBe(idleCursor);
    expect(run(resting, changed(emptyPlan)).cursor).toBe(idleCursor);
    expect(run(erasing, changed(emptyPlan)).cursor).toBe(idleCursor);
    expect(run(erasing, changed(wallPlan)).cursor).toBe(erasing.cursor);
  });
});
