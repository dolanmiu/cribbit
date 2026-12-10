import { useEffect, useState } from "react";
import type { CanvasTexture } from "three";

import { useMermaid } from "../../mermaid/useMermaid";
import { drawDiagramFace, sizedSvg } from "./diagramFace";

/**
 * The diagram `source`, titled `title`, drawn by Mermaid and painted onto a
 * texture for the whiteboard's face: `null` until it's drawn, and if Mermaid
 * can't draw it, so the face stays white. It's let go of once it's replaced.
 */
export const useDiagramTexture = (title: string, source: string): CanvasTexture | null => {
  const drawing = useMermaid(source);
  const svg = drawing.kind === "drawn" ? drawing.svg : null;
  const [texture, setTexture] = useState<CanvasTexture | null>(null);

  useEffect(() => {
    if (svg === null) {
      return undefined;
    }

    let current = true;
    let painted: CanvasTexture | null = null;
    const image = new Image();
    const url = URL.createObjectURL(new Blob([sizedSvg(svg)], { type: "image/svg+xml" }));

    image.onload = () => {
      URL.revokeObjectURL(url);

      if (current) {
        painted = drawDiagramFace(title, image);
        setTexture(painted);
      }
    };
    image.onerror = () => URL.revokeObjectURL(url);
    image.src = url;

    return () => {
      current = false;
      painted?.dispose();
    };
  }, [svg, title]);

  return svg === null ? null : texture;
};
