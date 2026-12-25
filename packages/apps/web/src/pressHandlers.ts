import type { ThreeEvent } from "@react-three/fiber";

/** How many pixels a press may slip and still be one, rather than the start of turning the view. */
const slip = 5;

/** Most things can be pressed whenever they're seen. */
const always = () => true;

/**
 * Pointer handlers for something in the meadow you can press: a critter, a
 * pet, a piece or a flower. Dragging turns the view wherever it starts, so
 * this waits for the button to come back up where it went down. With nothing
 * to do it gives no handlers, and presses pass through to what's behind, as
 * they do past anything while it isn't `inReach`.
 */
export const pressHandlers = (onPress: (() => void) | null, inReach: () => boolean = always) => {
  return onPress === null
    ? {}
    : {
        onClick: (event: ThreeEvent<MouseEvent>) => {
          if (!inReach()) {
            return;
          }

          event.stopPropagation();

          if (event.delta <= slip) {
            onPress();
          }
        },
      };
};
