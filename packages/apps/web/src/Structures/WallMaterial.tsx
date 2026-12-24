import { PatternMaterial } from "../PatternMaterial/PatternMaterial";
import type { WallPart } from "./wallGeometry";
import { housePaint, partColours } from "./wallLook";

type WallMaterialProps = {
  readonly part: WallPart;
  /** The house it's part of, which its walls are painted by. */
  readonly house: string | null;
};

/**
 * Walls are brick in their house's own paint, on a stone footing.
 */
export const WallMaterial = ({ part, house }: WallMaterialProps) => {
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
