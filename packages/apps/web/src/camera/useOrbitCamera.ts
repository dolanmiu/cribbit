import {
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import type { PanStatus } from "../LifeHud/LifeHud";
import { cameraKeyOf } from "./cameraKeys";
import {
  closeUp,
  dragged,
  homeFor,
  homeOrbit,
  type InSight,
  type Orbit,
  type Screen,
  scrolled,
  turned,
  zoomed,
} from "./orbit";

type Point = { readonly x: number; readonly y: number };

/** What dragging one button or finger does: turn the view, slide the ground, or nothing until another joins it. */
type Drag = "turn" | "slide" | "wait";

type Held = Point & { readonly drag: Drag };

/** What a drag does by the button that began it: main, middle, then right. */
const dragOf = (button: number, mainTurns: boolean): Drag => {
  const byButton: readonly Drag[] = mainTurns
    ? ["turn", "slide", "slide"]
    : // The middle button turns the view while the main one is busy building.
      ["wait", "turn", "slide"];

  return byButton[button] ?? "wait";
};

/** What the camera reads each frame: where it's headed, and the keys pushing it there. */
export type CameraWishes = {
  goal: Orbit;
  readonly held: Set<string>;
  /** Set while it's going somewhere by itself, rather than following a hand. */
  gliding: boolean;
  /** Set until the camera has opened on a view that suits the screen. */
  opening: boolean;
};

/** Mice on some systems scroll by lines, each worth about this many pixels. */
const pixelsPerLine = 16;

/** A trackpad's pinch arrives as scrolling with Control held, in much smaller steps. */
const pinchGain = 7;

const middleOf = ([a, b]: readonly Point[]): Point => {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
};

const spreadOf = ([a, b]: readonly Point[]): number => {
  return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
};

/** The shape of the screen the meadow is on, or none before it's on one. */
const screenOf = (stage: HTMLElement | null): Screen => ({
  width: stage?.clientWidth ?? 0,
  height: stage?.clientHeight ?? 0,
});

type OrbitCameraOptions = {
  /** Whether the main button, or one finger, turns the view, rather than being needed for something else. */
  readonly mainTurns: boolean;
  /** Called when a second finger lands, for whatever the first had begun to be dropped. */
  readonly onTwoFingers: () => void;
};

/**
 * The camera as a model you turn in your hands: drag to turn it, drag with
 * another button to slide the ground about, and scroll to come closer. The
 * camera reads refs every frame while React state only tracks what the HUD
 * reports, so moving it never draws React again.
 */
export const useOrbitCamera = ({ mainTurns, onTwoFingers }: OrbitCameraOptions) => {
  const stage = useRef<HTMLElement>(null);
  const wishes = useRef<CameraWishes>({
    goal: homeOrbit,
    held: new Set(),
    gliding: false,
    opening: true,
  });
  /** Every button or finger down on the meadow, and where it was last. */
  const pointers = useRef(new Map<number, Held>());
  const [isPanning, setIsPanning] = useState(false);
  const [hasReset, setHasReset] = useState(false);

  useEffect(() => {
    const down = pointers.current;
    const heightOf = () => stage.current?.clientHeight ?? window.innerHeight;

    const onMove = (event: PointerEvent) => {
      const from = down.get(event.pointerId);

      if (from === undefined) {
        return;
      }

      const { goal } = wishes.current;
      const before = [...down.values()];
      const to = { ...from, x: event.clientX, y: event.clientY };

      down.set(event.pointerId, to);
      wishes.current.gliding = false;

      if (before.length === 1) {
        const [dx, dy] = [to.x - from.x, to.y - from.y];
        const after: Readonly<Record<Drag, () => Orbit>> = {
          turn: () => turned(goal, dx, dy),
          slide: () => dragged(goal, dx, dy, heightOf()),
          wait: () => goal,
        };

        wishes.current.goal = after[from.drag]();
      } else if (before.length === 2) {
        const after = [...down.values()];
        const [was, is] = [middleOf(before), middleOf(after)];

        wishes.current.goal = zoomed(
          dragged(goal, is.x - was.x, is.y - was.y, heightOf()),
          spreadOf(before) / spreadOf(after),
        );
      }
    };

    const onEnd = (event: PointerEvent) => down.delete(event.pointerId);

    // On the window, so a drag carries on over the tray and past the edge of the page.
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onEnd);
    window.addEventListener("pointercancel", onEnd);

    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onEnd);
      window.removeEventListener("pointercancel", onEnd);
    };
  }, []);

  useEffect(() => {
    const element = stage.current;

    const onWheel = (event: WheelEvent) => {
      // Or the browser would zoom the page, or go back, instead.
      event.preventDefault();

      const lines = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? pixelsPerLine : 1;

      wishes.current.gliding = false;
      wishes.current.goal = scrolled(
        wishes.current.goal,
        event.deltaY * lines * (event.ctrlKey ? pinchGain : 1),
      );
    };

    // React's own wheel handlers are passive, and can't stop the browser zooming.
    element?.addEventListener("wheel", onWheel, { passive: false });

    return () => element?.removeEventListener("wheel", onWheel);
  }, []);

  const onPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    const down = pointers.current;

    if (event.pointerType !== "touch") {
      down.clear();
    } else if (down.size === 1) {
      onTwoFingers();
    }

    down.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
      drag: dragOf(event.button, mainTurns),
    });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const key = cameraKeyOf(event.key);

    if (key === null || event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }

    event.preventDefault();
    wishes.current.gliding = false;
    wishes.current.held.add(key);
    setHasReset(false);
    setIsPanning(true);
  };

  const onKeyUp = (event: KeyboardEvent<HTMLElement>) => {
    const key = cameraKeyOf(event.key);

    if (key !== null) {
      wishes.current.held.delete(key);
      setIsPanning(wishes.current.held.size > 0);
    }
  };

  const onBlur = () => {
    wishes.current.held.clear();
    setIsPanning(false);
  };

  const recentre = () => {
    const { width, height } = screenOf(stage.current);
    const home = homeFor(width, height);
    // Back the short way round, however many times it's been turned.
    const laps = Math.round((wishes.current.goal.turn - home.turn) / (2 * Math.PI));

    wishes.current.gliding = true;
    wishes.current.goal = { ...home, turn: home.turn + laps * 2 * Math.PI };
    wishes.current.held.clear();
    setIsPanning(false);
    setHasReset(true);
  };

  const comeCloserTo = useCallback(
    (at: { readonly x: number; readonly z: number }, isInSight?: InSight) => {
      wishes.current.gliding = true;
      wishes.current.goal = closeUp(wishes.current.goal, at, screenOf(stage.current), isInSight);
      setHasReset(false);
    },
    [],
  );

  const panStatus: PanStatus = isPanning ? "panning" : hasReset ? "centred" : "idle";

  return {
    stage,
    wishes,
    stageHandlers: {
      onBlur,
      // The right button slides the ground, so it has no menu.
      onContextMenu: (event: MouseEvent<HTMLElement>) => event.preventDefault(),
      onKeyDown,
      onKeyUp,
      onPointerDown,
      onPointerMove: () => setHasReset(false),
    },
    panStatus,
    recentre,
    /** Brings the view a little nearer to somebody, as when they're chosen, from wherever they're in sight. */
    comeCloserTo,
  };
};
