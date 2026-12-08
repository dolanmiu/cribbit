import { createContext, type ReactNode, useContext } from "react";

import { ghostLooks } from "../Structures/wallLook";

/** How a piece is drawn: as it stands, or as a ghost of where it would go. */
export type PaintTone = "solid" | "add" | "blocked";

const ToneContext = createContext<PaintTone>("solid");

/**
 * Draws everything inside it in `tone`. A piece the shop is placing is a
 * flat, see-through ghost, sage where it fits and terracotta where it
 * doesn't, as walls are in build mode, so it never reads as already there.
 */
export function PaintAs({
  tone,
  children,
}: {
  readonly tone: PaintTone;
  readonly children: ReactNode;
}) {
  return <ToneContext value={tone}>{children}</ToneContext>;
}

/**
 * A furniture part's material: cel-shaded in its own colour, like the rest
 * of the meadow, or the ghost look the piece is drawn in. Models paint every
 * part through this, so any of them can be a ghost without knowing it.
 */
export function Paint({
  color,
  glow = null,
}: {
  readonly color: string;
  readonly glow?: string | null;
}) {
  const tone = useContext(ToneContext);

  if (tone === "solid") {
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
}
