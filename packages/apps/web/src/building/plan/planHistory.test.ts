import { describe, expect, it } from "vitest";

import { emptyPlan } from "@cribbit/crib/ground";

import { built, square } from "../planFixtures.test-utils";
import {
  emptyHistory,
  mostUndoable,
  recorded,
  redone,
  restoredOver,
  samePlan,
  undone,
} from "./planHistory";

const room = built(square(2, 2, 1));
const change = { before: emptyPlan, after: room };

describe("plan history", () => {
  it("keeps what changed the plan, and not what the stored plan turned down", () => {
    expect(recorded(emptyHistory, change)).toEqual({ undo: [change], redo: [] });
    expect(recorded(emptyHistory, { before: room, after: { ...room, nextId: 99 } })).toBe(
      emptyHistory,
    );
  });

  it("goes back at most so far", () => {
    const changes = Array.from({ length: mostUndoable + 5 }, () => change);
    const history = changes.reduce(recorded, emptyHistory);

    expect(history.undo).toHaveLength(mostUndoable);
  });

  it("steps back and forward, and does nothing with nothing to step to", () => {
    const history = recorded(emptyHistory, change);

    expect(undone(history)).toEqual({ undo: [], redo: [change] });
    expect(redone(undone(history))).toEqual(history);
    expect(undone(emptyHistory)).toBe(emptyHistory);
    expect(redone(emptyHistory)).toBe(emptyHistory);
  });

  it("forgets what was undone once something new is built", () => {
    const history = undone(recorded(emptyHistory, change));

    expect(recorded(history, { before: room, after: emptyPlan }).redo).toEqual([]);
  });

  it("tells plans apart by what's built, not by how far their ids have counted", () => {
    expect(samePlan(room, { ...room, nextId: room.nextId + 10 })).toBe(true);
    expect(samePlan(room, emptyPlan)).toBe(false);
    expect(samePlan(room, built(square(2, 2, 2)))).toBe(false);
  });

  it("counts ids on from whichever plan got further, so none is handed out twice", () => {
    expect(restoredOver(emptyPlan, room).nextId).toBe(room.nextId);
    expect(restoredOver(room, emptyPlan)).toEqual(room);
  });
});
