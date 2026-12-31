import type { Sheet } from "@punktown/crib";

import { Paint } from "../Paint";
import { furnitureColours as colours } from "../palette";
import { useDiagramTexture } from "./useDiagramTexture";

/** The board's face, which the picture is drawn in the proportions of. */
const face = { width: 1, height: 0.625, middle: 0.72 } as const;

/** The whiteboard's face, showing `diagram` once Mermaid has drawn it. */
const DiagramFace = ({ diagram, count }: { readonly diagram: Sheet; readonly count: number }) => {
  const picture = useDiagramTexture(diagram.title, diagram.text);

  return (
    <mesh name={`whiteboard face: ${count} diagrams`} position={[0, face.middle, 0.016]}>
      <planeGeometry args={[face.width, face.height]} />
      <Paint color="#ffffff" picture={picture} />
    </mesh>
  );
};

/**
 * A whiteboard on two legs, its front facing +z, showing the diagram agents
 * drew on it last; its card shows every one in full.
 */
export const Whiteboard = ({ diagrams }: { readonly diagrams: readonly Sheet[] | null }) => {
  const shown = diagrams ?? [];
  const newest = shown.reduce<Sheet | null>(
    (latest, diagram) =>
      latest === null || (diagram.writtenAtMs ?? Infinity) > (latest.writtenAtMs ?? Infinity)
        ? diagram
        : latest,
    null,
  );
  const legHeight = face.middle + face.height / 2 + 0.02;

  return (
    <group name="whiteboard">
      {[-1, 1].map((side) => (
        <group key={side} position-x={side * (face.width / 2 + 0.03)}>
          <mesh castShadow position={[0, legHeight / 2, 0]}>
            <boxGeometry args={[0.04, legHeight, 0.04]} />
            <Paint color={colours.leaf} />
          </mesh>
          <mesh castShadow position={[0, 0.02, 0]} receiveShadow>
            <boxGeometry args={[0.08, 0.04, 0.3]} />
            <Paint color={colours.leaf} />
          </mesh>
        </group>
      ))}
      <mesh castShadow position={[0, face.middle, 0]}>
        <boxGeometry args={[face.width + 0.04, face.height + 0.04, 0.03]} />
        <Paint color={colours.drawer} />
      </mesh>
      {newest === null ? (
        <mesh name="whiteboard face: 0 diagrams" position={[0, face.middle, 0.016]}>
          <planeGeometry args={[face.width, face.height]} />
          <Paint color="#ffffff" />
        </mesh>
      ) : (
        <DiagramFace count={shown.length} diagram={newest} />
      )}
      <mesh position={[0, face.middle - face.height / 2 - 0.04, 0.05]}>
        <boxGeometry args={[face.width * 0.8, 0.02, 0.08]} />
        <Paint color={colours.drawer} />
      </mesh>
    </group>
  );
};
