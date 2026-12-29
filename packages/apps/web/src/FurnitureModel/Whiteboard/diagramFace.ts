import { CanvasTexture, SRGBColorSpace } from "three";

import { furnitureColours as colours, furnitureLettering } from "../palette";

/** The whiteboard's face, in canvas pixels, in its proportions. */
export const diagramFace = { width: 512, height: 320, title: 40, margin: 14 } as const;

/**
 * `svg` with its size set from its view box: Mermaid sizes a drawing to fill
 * its page, which an image drawn onto a canvas has none of. The rest of its
 * style stays, since that's where Mermaid names its colours.
 */
export const sizedSvg = (svg: string): string => {
  const drawing = new DOMParser().parseFromString(svg, "image/svg+xml")
    .documentElement as unknown as SVGSVGElement;
  const [, , width, height] = (drawing.getAttribute("viewBox") ?? "").split(/[\s,]+/).map(Number);

  if (!(width > 0 && height > 0)) {
    return svg;
  }

  drawing.setAttribute("width", String(width));
  drawing.setAttribute("height", String(height));
  drawing.style.removeProperty("max-width");

  return new XMLSerializer().serializeToString(drawing);
};

/**
 * The newest diagram as the meadow shows it: its title in marker along the
 * top, and the drawing scaled to fit beneath, on white. Gives `null` where
 * there's no canvas to draw on.
 */
export const drawDiagramFace = (title: string, drawing: HTMLImageElement): CanvasTexture | null => {
  const canvas = document.createElement("canvas");
  const { width, height, title: titleHeight, margin } = diagramFace;

  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext("2d");

  if (context === null) {
    return null;
  }

  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  context.fillStyle = colours.leaf;
  context.font = `bold 22px ${furnitureLettering}`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(title, width / 2, titleHeight / 2 + 4, width - margin * 2);

  const room = { width: width - margin * 2, height: height - titleHeight - margin };
  const scale = Math.min(room.width / drawing.naturalWidth, room.height / drawing.naturalHeight, 2);
  const across = drawing.naturalWidth * scale;
  const down = drawing.naturalHeight * scale;

  if (Number.isFinite(scale) && scale > 0) {
    context.drawImage(
      drawing,
      (width - across) / 2,
      titleHeight + (room.height - down) / 2,
      across,
      down,
    );
  }

  const texture = new CanvasTexture(canvas);

  texture.colorSpace = SRGBColorSpace;

  return texture;
};
