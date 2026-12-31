import { act, renderHook, waitFor } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { bareHome, type Block, type HomePlan } from "@punktown/crib/ground";
import { nearPlots } from "@punktown/crib/testing/sampleTown";

import { contentsOf, pointerOver } from "./buildFixtures.test-utils";
import { actOnHome, type HomeAction } from "./homeAction";
import { applied, changeBetween, type HomeChange, noChange } from "./homeChange";
import { useBuildMode } from "./useBuildMode";

const [first, second, third] = nearPlots;
const nothingOut: readonly Block[] = [];

const renderBuildMode = (
  active = true,
  onEdit = vi.fn<(action: HomeAction) => Promise<HomeChange>>(async () => noChange),
) => {
  const onRestore = vi.fn(async () => true);
  const view = renderHook(
    ({ isActive, home }) => useBuildMode(isActive, { home, onEdit, onRestore }, nothingOut),
    { initialProps: { isActive: active, home: bareHome } },
  );

  return { ...view, onEdit };
};

/**
 * Build mode over a plan stored in memory, the way Firestore keeps it: strokes
 * land there and come back as the plan, and someone else can build on it too.
 */
const renderShared = () => {
  const store: { home: HomePlan; show: (home: HomePlan) => void } = {
    home: bareHome,
    show: () => {},
  };
  const land = (home: HomePlan) => {
    store.home = home;
    store.show(home);
  };
  const onEdit = async (action: HomeAction): Promise<HomeChange> => {
    const before = store.home;

    land(actOnHome(before, action));

    return changeBetween(before, store.home);
  };
  const onRestore = async (change: HomeChange): Promise<boolean> => {
    const before = store.home;

    land(applied(before, change));

    return store.home !== before;
  };
  const view = renderHook(() => {
    const [home, setHome] = useState(bareHome);

    store.show = setHome;

    return useBuildMode(true, { home, onEdit, onRestore }, nothingOut);
  });

  return {
    ...view,
    someoneElse: (action: HomeAction) => act(() => land(actOnHome(store.home, action))),
  };
};

type Rendered = { current: ReturnType<typeof useBuildMode> };

/** Clicks a plot, and waits for the stored plan to have taken it. */
const click = async (result: Rendered, plot: number) => {
  await act(async () => {
    result.current.onPointer?.({ type: "pointerDown", pointer: pointerOver(plot) });
  });
  await act(async () => result.current.onPointer?.({ type: "pointerUp" }));
};

const landOf = (result: Rendered) => contentsOf(result.current.home).land;

describe("useBuildMode", () => {
  it("listens to nothing outside build mode", () => {
    const { result } = renderBuildMode(false);

    expect(result.current.onPointer).toBeNull();
    expect(result.current.ghost).toBeNull();
    expect(result.current.note).toBe("");
  });

  it("shows a stroke as it's drawn, and sends it on once when it's done", async () => {
    const { result, onEdit } = renderBuildMode();

    act(() => result.current.onPointer?.({ type: "pointerDown", pointer: pointerOver(first) }));

    expect(contentsOf(result.current.shown).land).toEqual([first]);
    expect(landOf(result)).toEqual([]);
    expect(onEdit).not.toHaveBeenCalled();

    // Over the tray, say, where the meadow never hears of it.
    await act(async () => window.dispatchEvent(new Event("pointerup")));

    expect(landOf(result)).toEqual([first]);
    expect(onEdit.mock.calls).toEqual([[{ type: "raise", plots: [first] }]]);
  });

  it("takes the stored plan whenever it changes, and puts it back when a stroke never reaches it", async () => {
    const { result, rerender } = renderBuildMode(
      true,
      vi.fn(async () => Promise.reject(new Error("offline"))),
    );
    const theirs = actOnHome(bareHome, { type: "raise", plots: [second] });

    rerender({ isActive: true, home: theirs });
    expect(landOf(result)).toEqual([second]);

    await click(result, first);

    await waitFor(() => expect(landOf(result)).toEqual([second]));
  });

  it("undoes the player's own strokes one at a time, and does them again", async () => {
    const { result } = renderShared();

    expect(result.current.canUndo).toBe(false);
    await click(result, first);
    await click(result, first);
    expect(contentsOf(result.current.home).blocks).toHaveProperty(`${first}:0`);

    await act(async () => result.current.undo());
    expect(contentsOf(result.current.home)).toMatchObject({ land: [first], blocks: {} });

    await act(async () => result.current.undo());
    expect(landOf(result)).toEqual([]);
    expect(result.current.canUndo).toBe(false);

    await act(async () => result.current.redo());
    expect(landOf(result)).toEqual([first]);
    expect(result.current.canRedo).toBe(true);

    // Building something else instead leaves nothing to do again.
    await click(result, second);
    expect(result.current.canRedo).toBe(false);
  });

  it("undoes only its own, and leaves what someone else has built meanwhile", async () => {
    const { result, someoneElse } = renderShared();

    await click(result, first);
    someoneElse({ type: "raise", plots: [third] });
    await act(async () => result.current.undo());

    expect(landOf(result)).toEqual([third]);
    expect(result.current.canRedo).toBe(true);
  });

  it("says so when somebody has already changed all of what's being undone", async () => {
    const { result, someoneElse } = renderShared();

    await click(result, first);
    someoneElse({ type: "clear", land: [first], blocks: [], paths: [], walls: [] });
    await act(async () => result.current.undo());

    expect(result.current.note).toBe("Someone else has built there since, so that can't be undone");
    expect(result.current.canUndo).toBe(false);

    act(() => result.current.chooseTool("path"));

    expect(result.current.note).not.toContain("Someone else");
  });
});
