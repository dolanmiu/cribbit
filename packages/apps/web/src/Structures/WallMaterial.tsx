import type { Tone } from "../building/mode/planViews";
import type { WallPart } from "./wallGeometry";
import { ghostLooks, partColours } from "./wallLook";

type WallMaterialProps = {
  tone: Tone;
  part: WallPart;
};

/**
 * Standing walls are cel-shaded like the rest of the meadow; previews are flat,
 * see-through ghosts so they never read as already built.
 */
export const WallMaterial = ({ tone, part }: WallMaterialProps) => {
  if (tone === "solid") {
    return (
      <meshToonMaterial
        color={partColours[part]}
        opacity={part === "glass" ? 0.8 : 1}
        transparent={part === "glass"}
      />
    );
  }

  const look = ghostLooks[tone];

  return (
    <meshBasicMaterial color={look.colour} depthWrite={false} opacity={look.opacity} transparent />
  );
};
