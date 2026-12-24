import { act, createEvent, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { homeOrbit } from "./orbit";
import { useOrbitCamera } from "./useOrbitCamera";

import "@testing-library/jest-dom/vitest";

const main = 0;
const middle = 1;
const right = 2;

const renderStage = ({ mainTurns = true, onTwoFingers = () => {} } = {}) => {
  const camera: { current: ReturnType<typeof useOrbitCamera> | null } = { current: null };
  const Stage = () => {
    const orbit = useOrbitCamera({ mainTurns, onTwoFingers });

    camera.current = orbit;

    return (
      <section aria-label="stage" ref={orbit.stage} tabIndex={0} {...orbit.stageHandlers}>
        {orbit.panStatus}
      </section>
    );
  };

  render(<Stage />);

  const goal = () => camera.current?.wishes.current.goal ?? homeOrbit;
  const held = () => [...(camera.current?.wishes.current.held ?? [])];

  return {
    stage: screen.getByRole("region", { name: "stage" }),
    goal,
    held,
    recentre: () => act(() => camera.current?.recentre()),
    comeCloserTo: (x: number, z: number) => act(() => camera.current?.comeCloserTo({ x, z })),
    isGliding: () => camera.current?.wishes.current.gliding,
  };
};

const pressAt = (stage: HTMLElement, button: number, x: number, y: number, pointerId = 1) =>
  fireEvent.pointerDown(stage, { button, clientX: x, clientY: y, pointerId, pointerType: "mouse" });

const drag = (stage: HTMLElement, button: number, dx: number, dy: number) => {
  pressAt(stage, button, 100, 100);
  fireEvent.pointerMove(window, { clientX: 100 + dx, clientY: 100 + dy, pointerId: 1 });
  fireEvent.pointerUp(window, { pointerId: 1 });
};

describe("useOrbitCamera", () => {
  it("turns the view with the main button and slides the ground with another", () => {
    const { stage, goal } = renderStage();

    drag(stage, main, 80, 0);
    expect(goal()).toMatchObject({ x: homeOrbit.x, z: homeOrbit.z, away: homeOrbit.away });
    expect(goal().turn).not.toBe(homeOrbit.turn);

    const { turn } = goal();

    drag(stage, right, 80, 0);
    expect(goal().turn).toBe(turn);
    expect(goal().x).not.toBe(homeOrbit.x);
  });

  it("stops following the pointer once the button is up", () => {
    const { stage, goal } = renderStage();

    drag(stage, main, 80, 0);

    const after = goal();

    fireEvent.pointerMove(window, { clientX: 400, clientY: 300, pointerId: 1 });
    expect(goal()).toBe(after);
  });

  it("leaves the main button to building, and turns with the middle one instead", () => {
    const { stage, goal } = renderStage({ mainTurns: false });

    drag(stage, main, 80, 0);
    expect(goal()).toEqual(homeOrbit);

    drag(stage, middle, 80, 0);
    expect(goal().turn).not.toBe(homeOrbit.turn);
  });

  it("comes closer as two fingers spread, and drops what the first had begun", () => {
    const onTwoFingers = vi.fn();
    const { stage, goal } = renderStage({ mainTurns: false, onTwoFingers });
    const touch = (x: number, pointerId: number) => ({
      button: main,
      clientX: x,
      clientY: 100,
      pointerId,
      pointerType: "touch",
    });

    fireEvent.pointerDown(stage, touch(100, 1));
    fireEvent.pointerMove(window, touch(120, 1));
    expect(goal()).toEqual(homeOrbit);
    expect(onTwoFingers).not.toHaveBeenCalled();

    fireEvent.pointerDown(stage, touch(220, 2));
    fireEvent.pointerMove(window, touch(320, 2));
    expect(onTwoFingers).toHaveBeenCalledOnce();
    expect(goal().away).toBeCloseTo(homeOrbit.away / 2, 5);
  });

  it("zooms with the wheel, and keeps the browser from zooming or opening a menu", () => {
    const { stage, goal } = renderStage();
    const wheel = createEvent.wheel(stage, { deltaY: 240 });
    const menu = createEvent.contextMenu(stage);

    fireEvent(stage, wheel);
    fireEvent(stage, menu);

    expect(goal().away).toBeGreaterThan(homeOrbit.away);
    expect(wheel.defaultPrevented).toBe(true);
    expect(menu.defaultPrevented).toBe(true);
  });

  it("moves for as long as its keys are held, and leaves shortcuts alone", () => {
    const { stage, held } = renderStage();

    fireEvent.keyDown(stage, { key: "W" });
    fireEvent.keyDown(stage, { key: "q" });
    expect(held()).toEqual(["w", "q"]);
    expect(stage).toHaveTextContent("panning");

    fireEvent.keyUp(stage, { key: "w" });
    expect(held()).toEqual(["q"]);

    fireEvent.blur(stage);
    expect(held()).toEqual([]);
    expect(stage).toHaveTextContent("idle");

    fireEvent.keyDown(stage, { key: "s", metaKey: true });
    expect(held()).toEqual([]);
  });

  it("goes back to the middle the short way round, however many times it's been turned", () => {
    const { stage, goal, recentre } = renderStage();

    drag(stage, main, 3000, 0);
    drag(stage, right, 300, 100);

    const { turn } = goal();

    recentre();
    expect(goal()).toMatchObject({ x: homeOrbit.x, z: homeOrbit.z, tilt: homeOrbit.tilt });
    expect(Math.abs(goal().turn - turn)).toBeLessThanOrEqual(Math.PI);
    expect(Math.cos(goal().turn)).toBeCloseTo(Math.cos(homeOrbit.turn), 10);
    expect(stage).toHaveTextContent("centred");
  });

  it("glides nearer to somebody, until a hand takes over", () => {
    const { stage, goal, comeCloserTo, isGliding } = renderStage();

    comeCloserTo(4, -3);
    expect(goal().away).toBeLessThan(homeOrbit.away);
    expect(isGliding()).toBe(true);

    drag(stage, main, 80, 0);
    expect(isGliding()).toBe(false);
  });
});
