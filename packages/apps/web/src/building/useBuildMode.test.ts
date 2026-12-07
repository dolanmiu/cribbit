import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { Lot } from "./lot/lot";
import type { PlanPointerEvent } from "./mode/buildModeState";
import { p } from "./planFixtures.test-utils";
import { useBuildMode } from "./useBuildMode";

const lot: Lot = { minX: 0, minZ: 0, maxX: 6, maxZ: 6 };

function renderBuildMode(active = true) {
  return renderHook(({ isActive }) => useBuildMode(lot, isActive), {
    initialProps: { isActive: active },
  });
}

function pointerAt(x: number, z: number, type: "pointerMove" | "pointerDown"): PlanPointerEvent {
  return { type, pointer: { at: p(x, z), wall: null, shiftKey: false } };
}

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
    rerender({ isActive: false });

    expect(result.current.view.drafts).toEqual([]);

    rerender({ isActive: true });
    act(() => result.current.cancel());

    expect(result.current.marker).toBeNull();
  });
});
