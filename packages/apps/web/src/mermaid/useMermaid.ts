import { useEffect, useState } from "react";

import { drawMermaid } from "./drawMermaid";

/** How far drawing a diagram has got: under way, drawn as SVG, or beyond Mermaid. */
export type MermaidDrawing =
  | { readonly kind: "drawing" }
  | { readonly kind: "drawn"; readonly svg: string }
  | { readonly kind: "failed" };

/** `source` drawn by Mermaid, redrawn whenever it changes. */
export const useMermaid = (source: string): MermaidDrawing => {
  const [drawing, setDrawing] = useState<{ source: string; drawing: MermaidDrawing } | null>(null);

  useEffect(() => {
    let current = true;

    drawMermaid(source).then(
      (svg) => current && setDrawing({ source, drawing: { kind: "drawn", svg } }),
      () => current && setDrawing({ source, drawing: { kind: "failed" } }),
    );

    return () => {
      current = false;
    };
  }, [source]);

  return drawing?.source === source ? drawing.drawing : { kind: "drawing" };
};
