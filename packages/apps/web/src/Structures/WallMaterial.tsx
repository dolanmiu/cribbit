import type { Tone } from "../building/mode/planViews";
import { PatternMaterial } from "../PatternMaterial/PatternMaterial";
import type { WallPart } from "./wallGeometry";
import { ghostLooks, housePaint, partColours } from "./wallLook";

type WallMaterialProps = {
  readonly tone: Tone;
  readonly part: WallPart;
  /** The house it's part of, which its walls are painted by. */
  readonly house: string | null;
};

/**
 * Standing walls are brick in their house's own paint, on a stone footing;
 * previews are flat, see-through ghosts so they never read as already built.
 */
export const WallMaterial = ({ tone, part, house }: WallMaterialProps) => {
  if (tone !== "solid") {
    const look = ghostLooks[tone];

    return (
      <meshBasicMaterial
        color={look.colour}
        depthWrite={false}
        opacity={look.opacity}
        transparent
      />
    );
  }

  if (part === "wall") {
    return <PatternMaterial color={housePaint(house)} pattern="brick" />;
  }

  if (part === "footing" || part === "door") {
    return (
      <PatternMaterial color={partColours[part]} pattern={part === "door" ? "planks" : "brick"} />
    );
  }

  return (
    <meshToonMaterial
      color={partColours[part]}
      opacity={part === "glass" ? 0.8 : 1}
      transparent={part === "glass"}
    />
  );
};
