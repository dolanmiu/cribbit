import { useFrame, useThree } from "@react-three/fiber";
import { type RefObject, useEffect, useRef } from "react";

import {
  getEdgePanDirection,
  panCamera,
  type PanDirection,
  type PointerPosition,
} from "../edgePan";

type CameraRigProps = {
  pointerRef: RefObject<PointerPosition | null>;
  keyboardDirectionRef: RefObject<PanDirection | null>;
  resetRequestRef: RefObject<number>;
};

/**
 * Moves the camera every frame from refs rather than state, so panning never
 * re-renders the React tree that describes the scene.
 */
export const CameraRig = ({
  pointerRef,
  keyboardDirectionRef,
  resetRequestRef,
}: CameraRigProps) => {
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  const lastResetRequestRef = useRef(resetRequestRef.current);

  useEffect(() => {
    camera.lookAt(0, 0, 0);
  }, [camera]);

  useFrame((_, delta) => {
    if (lastResetRequestRef.current !== resetRequestRef.current) {
      camera.position.x = 12;
      camera.position.y = 16;
      camera.position.z = 12;
      lastResetRequestRef.current = resetRequestRef.current;
    }

    const direction =
      keyboardDirectionRef.current ??
      getEdgePanDirection(pointerRef.current, size.width, size.height);

    panCamera(camera.position, direction, delta);
  });

  return null;
};
