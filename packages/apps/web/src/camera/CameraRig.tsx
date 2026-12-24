import { useFrame } from "@react-three/fiber";
import { type RefObject, useRef } from "react";

import { usePrefersReducedMotion } from "../usePrefersReducedMotion";
import { pushOf } from "./cameraKeys";
import { eased, eyeOf, homeFor, type Orbit, pushed } from "./orbit";
import type { CameraWishes } from "./useOrbitCamera";

/** The longest a frame is taken to be, so a tab left and come back to doesn't leap. */
const longestFrame = 0.05;

/**
 * Moves the camera every frame from refs rather than state, so turning the
 * meadow never re-renders the React tree that describes it. It follows where
 * it's asked to go a little behind, which is what gives it weight; with
 * reduced motion it goes straight there.
 */
export const CameraRig = ({ wishes }: { readonly wishes: RefObject<CameraWishes> }) => {
  const view = useRef<Orbit | null>(null);
  const still = usePrefersReducedMotion();

  useFrame(({ camera, size }, delta) => {
    const wish = wishes.current;
    const seconds = Math.min(delta, longestFrame);

    if (wish.opening) {
      wish.goal = homeFor(size.width, size.height);
      wish.opening = false;
    }

    const push = pushOf(wish.held);

    if (push !== null) {
      wish.goal = pushed(wish.goal, push, seconds);
    }

    const next =
      view.current === null || still
        ? wish.goal
        : eased(view.current, wish.goal, seconds, wish.gliding ? "gliding" : "steered");

    view.current = next;
    camera.position.set(...eyeOf(next));
    camera.lookAt(next.x, 0, next.z);
  });

  return null;
};
