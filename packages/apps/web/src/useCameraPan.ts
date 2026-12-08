import { type KeyboardEvent, type PointerEvent, useRef, useState } from "react";

import {
  getEdgePanDirection,
  getKeyboardPanDirection,
  type PanDirection,
  type PointerPosition,
} from "./edgePan";
import type { PanStatus } from "./LifeHud/LifeHud";

const getPanStatus = (isPanning: boolean, hasReset: boolean): PanStatus => {
  if (isPanning) {
    return "panning";
  }

  return hasReset ? "centred" : "idle";
};

/**
 * Edge and keyboard panning for the stage. The camera reads refs every frame while
 * React state only tracks what the HUD reports, so panning stays smooth.
 */
export const useCameraPan = () => {
  const pointerRef = useRef<PointerPosition | null>(null);
  const keyboardDirectionRef = useRef<PanDirection | null>(null);
  const resetRequestRef = useRef(0);
  const viewportSizeRef = useRef({ width: 0, height: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [hasReset, setHasReset] = useState(false);

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const pointer = {
      x: event.clientX - bounds.left,
      y: event.clientY - bounds.top,
    };

    pointerRef.current = pointer;
    viewportSizeRef.current = { width: bounds.width, height: bounds.height };
    setHasReset(false);
    setIsPanning(
      keyboardDirectionRef.current !== null ||
        getEdgePanDirection(pointer, bounds.width, bounds.height) !== null,
    );
  };

  const onPointerLeave = () => {
    pointerRef.current = null;
    setIsPanning(keyboardDirectionRef.current !== null);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const direction = getKeyboardPanDirection(event.key);

    if (direction === null) {
      return;
    }

    event.preventDefault();
    keyboardDirectionRef.current = direction;
    setHasReset(false);
    setIsPanning(true);
  };

  const onKeyUp = (event: KeyboardEvent<HTMLElement>) => {
    if (getKeyboardPanDirection(event.key) === null) {
      return;
    }

    keyboardDirectionRef.current = null;
    setIsPanning(
      getEdgePanDirection(
        pointerRef.current,
        viewportSizeRef.current.width,
        viewportSizeRef.current.height,
      ) !== null,
    );
  };

  const onBlur = () => {
    keyboardDirectionRef.current = null;
    pointerRef.current = null;
    setIsPanning(false);
  };

  const recentre = () => {
    resetRequestRef.current += 1;
    pointerRef.current = null;
    keyboardDirectionRef.current = null;
    setIsPanning(false);
    setHasReset(true);
  };

  return {
    rigRefs: { pointerRef, keyboardDirectionRef, resetRequestRef },
    stageHandlers: { onBlur, onKeyDown, onKeyUp, onPointerLeave, onPointerMove },
    panStatus: getPanStatus(isPanning, hasReset),
    recentre,
  };
};
