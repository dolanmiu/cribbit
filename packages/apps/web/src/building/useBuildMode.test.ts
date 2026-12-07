import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { Lot } from "./grid/lot";
import { useBuildMode } from "./useBuildMode";

const lot: Lot = { minX: 0, minZ: 0, maxX: 6, maxZ: 6 };

function renderBuildMode(active = true) {
  return renderHook(({ isActive }) => useBuildMode(lot, isActive), {
    initialProps: { isActive: active },
  });
}

describe("useBuildMode", () => {
  it("listens to nothing outside build mode", () => {
    const { result } = renderBuildMode(false);

    expect(result.current.onGroundEvent).toBeNull();
    expect(result.current.onWallEvent).toBeNull();
    expect(result.current.marker).toBeNull();
  });

  it("previews a dragged wall as a ghost, then builds it on release", () => {
    const { result } = renderBuildMode();

    act(() => result.current.onGroundEvent?.({ type: "pressGround", point: { x: 1, z: 1 } }));
    act(() => result.current.onGroundEvent?.({ type: "hoverGround", point: { x: 3, z: 1 } }));

    expect(result.current.marker).toEqual({ x: 3, z: 1 });
    expect(result.current.walls.map((wall) => wall.tone)).toEqual(["add", "add"]);
    expect(result.current.posts).toHaveLength(3);
    expect(result.current.onWallEvent).toBeNull();

    act(() => result.current.onGroundEvent?.({ type: "releaseGround" }));

    expect(result.current.walls.map((wall) => wall.tone)).toEqual(["solid", "solid"]);
    expect(Object.keys(result.current.plan.walls)).toHaveLength(2);
  });

  it("lets walls catch the pointer once a tool acts on them", () => {
    const { result } = renderBuildMode();

    act(() => result.current.selectTool("door"));
    act(() => result.current.onWallEvent?.({ type: "hoverWall", key: "0,0:1,0" }));

    expect(result.current.tool).toBe("door");
    expect(result.current.note).toBe("Click a wall to fit a door");
    expect(result.current.onWallEvent).not.toBeNull();
  });

  it("keeps what was built but hides the preview when build mode closes", () => {
    const { result, rerender } = renderBuildMode();

    act(() => result.current.onGroundEvent?.({ type: "pressGround", point: { x: 1, z: 1 } }));
    act(() => result.current.onGroundEvent?.({ type: "hoverGround", point: { x: 3, z: 1 } }));
    rerender({ isActive: false });

    expect(result.current.walls).toEqual([]);

    rerender({ isActive: true });
    act(() => result.current.cancel());

    expect(result.current.marker).toBeNull();
  });
});
