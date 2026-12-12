import { act, renderHook, waitFor } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { rebaseEdit } from "../crib/planEdits";
import type { Lot } from "./lot/lot";
import type { PlanPointerEvent } from "./mode/buildModeState";
import { type BuildPlan, emptyPlan } from "./plan/buildPlan";
import type { BuildAction } from "./plan/buildPlanReducer";
import { type PlanChange, restoredOver, samePlan } from "./plan/planHistory";
import { built, p, square } from "./planFixtures.test-utils";
import { useBuildMode } from "./useBuildMode";

const lot: Lot = { minX: 0, minZ: 0, maxX: 6, maxZ: 6, fixtures: [] };

const renderBuildMode = (
  active = true,
  onEdit = vi.fn<(action: BuildAction) => Promise<PlanChange>>(async () => ({
    before: emptyPlan,
    after: emptyPlan,
  })),
  plan: BuildPlan = emptyPlan,
) => {
  const onRestore = vi.fn(async () => true);
  const view = renderHook(
    ({ isActive, stored }) => useBuildMode(lot, isActive, { plan: stored, onEdit, onRestore }),
    { initialProps: { isActive: active, stored: plan } },
  );

  return { ...view, onEdit };
};

/**
 * Build mode over a plan stored in memory, the way Firestore keeps it: edits
 * and restores land there and come back as the plan, and someone else can
 * build over it too.
 */
const renderShared = () => {
  const store: { plan: BuildPlan; show: (plan: BuildPlan) => void } = {
    plan: emptyPlan,
    show: () => {},
  };
  const land = (plan: BuildPlan) => {
    store.plan = plan;
    store.show(plan);
  };
  const onEdit = vi.fn(async (action: BuildAction): Promise<PlanChange> => {
    const before = store.plan;
    const after = rebaseEdit(before, action);

    land(after);

    return { before, after };
  });
  const onRestore = vi.fn(async (from: BuildPlan, to: BuildPlan) => {
    const stillThere = samePlan(store.plan, from);

    if (stillThere) {
      land(restoredOver(to, store.plan));
    }

    return stillThere;
  });
  const view = renderHook(() => {
    const [plan, setPlan] = useState(emptyPlan);

    store.show = setPlan;

    return useBuildMode(lot, true, { plan, onEdit, onRestore });
  });

  return {
    ...view,
    store,
    onRestore,
    someoneElseBuilds: (plan: BuildPlan) => act(() => land(plan)),
  };
};

const wallCount = (plan: BuildPlan): number => Object.keys(plan.walls).length;

const drawWall = (result: { current: ReturnType<typeof useBuildMode> }) => {
  act(() => result.current.onPointer?.(pointerAt(1, 1, "pointerDown")));
  act(() => result.current.onPointer?.(pointerAt(3, 1, "pointerMove")));
  act(() => result.current.onPointer?.({ type: "pointerUp" }));
};

const pointerAt = (x: number, z: number, type: "pointerMove" | "pointerDown"): PlanPointerEvent => {
  return { type, pointer: { at: p(x, z), wall: null, shiftKey: false } };
};

describe("useBuildMode", () => {
  it("listens to nothing outside build mode", () => {
    const { result } = renderBuildMode(false);

    expect(result.current.onPointer).toBeNull();
    expect(result.current.marker).toBeNull();
  });

  it("previews a dragged wall as a ghost, then builds it on release", () => {
    const { result } = renderBuildMode();

    act(() => result.current.onPointer?.(pointerAt(1, 1, "pointerDown")));
    act(() => result.current.onPointer?.(pointerAt(3, 1, "pointerMove")));

    expect(result.current.marker).toEqual({ at: p(3, 1), joined: false });
    expect(result.current.view.drafts.map((draft) => draft.tone)).toEqual(["add"]);
    expect(result.current.view.posts).toHaveLength(2);

    act(() => result.current.onPointer?.({ type: "pointerUp" }));

    expect(result.current.view.drafts).toEqual([]);
    expect(result.current.view.walls.map((wall) => wall.tone)).toEqual(["solid"]);
    expect(Object.keys(result.current.plan.walls)).toHaveLength(1);
  });

  it("switches tools and puts the tool's hint in the note", () => {
    const { result } = renderBuildMode();

    act(() => result.current.selectTool("door"));

    expect(result.current.tool).toBe("door");
    expect(result.current.note).toBe("Click a wall to fit a door, and drag to slide it");
  });

  it("keeps what was built but hides the preview when build mode closes", () => {
    const { result, rerender } = renderBuildMode();

    act(() => result.current.onPointer?.(pointerAt(1, 1, "pointerDown")));
    act(() => result.current.onPointer?.(pointerAt(3, 1, "pointerMove")));
    rerender({ isActive: false, stored: emptyPlan });

    expect(result.current.view.drafts).toEqual([]);

    rerender({ isActive: true, stored: emptyPlan });
    act(() => result.current.cancel());

    expect(result.current.marker).toBeNull();
  });

  it("sends each change on to the stored plan once", () => {
    const { result, onEdit } = renderBuildMode();

    drawWall(result);

    expect(onEdit).toHaveBeenCalledOnce();
    expect(onEdit.mock.calls[0][0]).toMatchObject({ type: "buildWalls" });
  });

  it("takes the stored plan whenever it changes, other players' walls and all", () => {
    const { result, rerender } = renderBuildMode();
    const theirs = built(square(2, 2, 2));

    rerender({ isActive: true, stored: theirs });

    expect(result.current.plan).toBe(theirs);
  });

  it("puts the stored plan back when a change never reaches it", async () => {
    const { result } = renderBuildMode(
      true,
      vi.fn(async () => Promise.reject(new Error("offline"))),
    );

    drawWall(result);

    await waitFor(() => expect(result.current.plan).toBe(emptyPlan));
  });

  it("has nothing to undo until the player builds something", () => {
    const { result } = renderShared();

    expect(result.current.canUndo).toBe(false);
    expect(result.current.canRedo).toBe(false);
  });

  it("undoes the player's own building, and does it again", async () => {
    const { result } = renderShared();

    drawWall(result);
    await waitFor(() => expect(result.current.canUndo).toBe(true));
    expect(wallCount(result.current.plan)).toBe(1);

    act(() => result.current.undo());
    await waitFor(() => expect(result.current.canRedo).toBe(true));
    expect(wallCount(result.current.plan)).toBe(0);
    expect(result.current.canUndo).toBe(false);

    act(() => result.current.redo());
    await waitFor(() => expect(result.current.canUndo).toBe(true));
    expect(wallCount(result.current.plan)).toBe(1);
    expect(result.current.canRedo).toBe(false);
  });

  it("never hands out an id twice, after undoing", async () => {
    const { result, store } = renderShared();

    drawWall(result);
    await waitFor(() => expect(result.current.canUndo).toBe(true));
    const counted = store.plan.nextId;

    act(() => result.current.undo());
    await waitFor(() => expect(result.current.canRedo).toBe(true));

    expect(store.plan.nextId).toBe(counted);
  });

  it("won't undo over someone else's building, and says so", async () => {
    const { result, onRestore, someoneElseBuilds } = renderShared();
    const theirs = built(square(4, 4, 1));

    drawWall(result);
    await waitFor(() => expect(result.current.canUndo).toBe(true));
    someoneElseBuilds(theirs);

    act(() => result.current.undo());

    await waitFor(() =>
      expect(result.current.note).toBe("Someone else has built since, so that can't be undone"),
    );
    expect(onRestore).toHaveBeenCalledOnce();
    expect(result.current.plan).toBe(theirs);
    expect(result.current.canUndo).toBe(false);

    act(() => result.current.selectTool("door"));

    expect(result.current.note).not.toContain("Someone else");
  });

  it("forgets what was undone once the player builds again", async () => {
    const { result } = renderShared();

    drawWall(result);
    await waitFor(() => expect(result.current.canUndo).toBe(true));
    act(() => result.current.undo());
    await waitFor(() => expect(result.current.canRedo).toBe(true));

    drawWall(result);

    await waitFor(() => expect(result.current.canRedo).toBe(false));
    expect(result.current.canUndo).toBe(true);
  });
});
