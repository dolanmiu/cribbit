import { useEffect, useMemo } from "react";
import { CanvasTexture, SRGBColorSpace } from "three";

import { type CalendarPage, wrapLines } from "../../furniture/calendarPage";
import { furnitureColours as colours, furnitureLettering } from "../palette";

/** The page's size in pixels, in the page's own proportions. */
const size = { width: 256, height: 320 } as const;
const margin = 22;
const font = furnitureLettering;

/** Draws `page` onto a canvas, or gives `null` where there's no canvas to draw on. */
const drawPage = ({ month, day, today }: CalendarPage): CanvasTexture | null => {
  const canvas = document.createElement("canvas");

  canvas.width = size.width;
  canvas.height = size.height;

  const context = canvas.getContext("2d");

  if (context === null) {
    return null;
  }

  context.fillStyle = colours.paper;
  context.fillRect(0, 0, size.width, size.height);
  context.fillStyle = colours.terracotta;
  context.fillRect(0, 0, size.width, 64);
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = colours.paper;
  context.font = `bold 38px ${font}`;
  context.fillText(month, size.width / 2, 34);
  context.fillStyle = colours.leaf;
  context.font = `bold 96px ${font}`;
  context.fillText(String(day), size.width / 2, 132);
  context.font = `26px ${font}`;
  context.fillStyle = today === null ? colours.sage : colours.leaf;

  const lines =
    today === null
      ? ["Nothing wired up"]
      : wrapLines(today, size.width - margin * 2, 3, (line) => context.measureText(line).width);

  lines.forEach((line, index) => context.fillText(line, size.width / 2, 212 + index * 32));

  const texture = new CanvasTexture(canvas);

  texture.colorSpace = SRGBColorSpace;

  return texture;
};

/**
 * A calendar page drawn as a texture, redrawn only when what it shows
 * changes, and let go of when it's no longer shown. Where there is no canvas
 * to draw on, it gives `null` and the page stays blank paper.
 */
export const usePageTexture = (page: CalendarPage): CanvasTexture | null => {
  const { month, day, today } = page;
  const texture = useMemo(() => drawPage({ month, day, today }), [month, day, today]);

  useEffect(() => () => texture?.dispose(), [texture]);

  return texture;
};
