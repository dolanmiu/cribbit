import { createContext, type ReactNode, useContext } from "react";
import { DoubleSide, type Texture } from "three";

import { ghostLooks } from "../Structures/wallLook";

/** How a piece is drawn: as it stands, or as a ghost of where it would go. */
export type PaintTone = "solid" | "add" | "blocked";

const ToneContext = createContext<PaintTone>("solid");

/**
 * Draws everything inside it in `tone`. A piece being placed in Buy mode is a
 * flat, see-through ghost, sage where it fits and terracotta where it
 * doesn't, as walls are in build mode, so it never reads as already there.
 */
export const PaintAs = ({
  tone,
  children,
}: {
  readonly tone: PaintTone;
  readonly children: ReactNode;
}) => {
  return <ToneContext value={tone}>{children}</ToneContext>;
};

/**
 * A furniture part's material: cel-shaded in its own colour, like the rest
 * of the meadow, or the ghost look the piece is drawn in. Models paint every
 * part through this, so any of them can be a ghost without knowing it. A part
 * can carry a picture, such as a calendar's page, which a ghost leaves off,
 * or be see-through, as glass is.
 */
export const Paint = ({
  color,
  glow = null,
  picture = null,
  see = null,
}: {
  readonly color: string;
  readonly glow?: string | null;
  readonly picture?: Texture | null;
  /** How opaque a see-through part is, such as a shower's glass; `null` for solid. */
  readonly see?: number | null;
}) => {
  const tone = useContext(ToneContext);

  if (tone === "solid" && see !== null) {
    return (
      <meshToonMaterial
        color={color}
        depthWrite={false}
        opacity={see}
        side={DoubleSide}
        transparent
      />
    );
  }

  if (tone === "solid") {
    if (picture !== null) {
      // A new material for each picture, since three only compiles a map in when a material is made.
      return <meshToonMaterial color={color} key={picture.uuid} map={picture} />;
    }

    return glow === null ? (
      <meshToonMaterial color={color} />
    ) : (
      <meshToonMaterial color={color} emissive={glow} emissiveIntensity={0.8} />
    );
  }

  const look = ghostLooks[tone];

  return (
    <meshBasicMaterial color={look.colour} depthWrite={false} opacity={look.opacity} transparent />
  );
};
