import { type Board, boardOf, furnitureSpecs } from "@punktown/crib";

import { Paint } from "../Paint";
import { furnitureColours as colours } from "../palette";
import { useBoardTexture } from "./useBoardTexture";

/** The board's face, which the picture is drawn in the proportions of. */
const face = { width: 1, height: 0.625, middle: 0.72 } as const;

/** A board nobody has laid out or written on, as Buy mode shows it. */
const blank = boardOf("", { layouts: [], cards: [] });

/**
 * A kanban board on two legs, its front facing +z, showing its columns, its
 * swim lanes and a sticky note for each card agents keep on it.
 */
export const KanbanBoard = ({ board }: { readonly board: Board | null }) => {
  const { width, depth } = furnitureSpecs["kanban-board"];
  const shown = board ?? blank;
  const picture = useBoardTexture(shown);
  const legHeight = face.middle + face.height / 2 + 0.02;

  return (
    <group name="kanban board">
      {[-1, 1].map((side) => (
        <group key={side} position-x={side * (face.width / 2 + 0.03)}>
          <mesh castShadow position={[0, legHeight / 2, 0]}>
            <boxGeometry args={[0.04, legHeight, 0.04]} />
            <Paint color={colours.darkWood} />
          </mesh>
          <mesh castShadow position={[0, 0.02, 0]} receiveShadow>
            <boxGeometry args={[0.08, 0.04, depth]} />
            <Paint color={colours.darkWood} />
          </mesh>
        </group>
      ))}
      <mesh castShadow position={[0, face.middle, 0]}>
        <boxGeometry args={[Math.min(width, face.width + 0.04), face.height + 0.04, 0.03]} />
        <Paint color={colours.wood} />
      </mesh>
      <mesh
        name={`kanban board face: ${shown.cards.length} cards`}
        position={[0, face.middle, 0.016]}
      >
        <planeGeometry args={[face.width, face.height]} />
        <Paint color={picture === null ? colours.paper : "#ffffff"} picture={picture} />
      </mesh>
    </group>
  );
};
