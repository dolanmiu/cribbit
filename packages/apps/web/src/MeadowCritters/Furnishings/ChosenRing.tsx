import { furnitureSpecs } from "@punktown/crib";
import type { FurnitureKind } from "@punktown/models";

import { sceneInk } from "../../sceneInk";

/** How far the ring stands off the piece, so it reads round any piece. */
const clearance = 0.18;

/**
 * A navy ring on the ground round the piece whose card is open, as the
 * build marker rings a joint, so it's clear which piece the card is about.
 */
export const ChosenRing = ({ kind }: { readonly kind: FurnitureKind }) => {
  const { width, depth } = furnitureSpecs[kind];
  const radius = Math.hypot(width, depth) / 2 + clearance;

  return (
    <mesh name="chosen ring" position-y={0.01} rotation-x={-Math.PI / 2}>
      <ringGeometry args={[radius, radius + 0.06, 48]} />
      <meshBasicMaterial color={sceneInk} />
    </mesh>
  );
};
