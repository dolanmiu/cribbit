import { useEffect, useMemo } from "react";
import { CanvasTexture, SRGBColorSpace } from "three";

import type { Board } from "@punktown/crib";

import { furnitureColours as colours, furnitureLettering } from "../palette";
import { boardFace, type BoardPicture, boardPicture } from "./boardPicture";

const font = furnitureLettering;

/** The sticky notes' colours, one per column, left to right. */
const noteColours = [
  colours.butter,
  colours.glass,
  colours.sage,
  colours.lilac,
  colours.pink,
  colours.drawer,
];

/** Draws `picture` onto a canvas, or gives `null` where there's no canvas to draw on. */
const drawBoard = ({ columns, lanes, cells }: BoardPicture): CanvasTexture | null => {
  const canvas = document.createElement("canvas");
  const { width, height, header, gutter, cardHeight, gap, padding } = boardFace;

  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext("2d");

  if (context === null) {
    return null;
  }

  // A sticky note has room for one line, so a long title is cut where it
  // runs out of room rather than at the last whole word, keeping more of it.
  const oneLine = (text: string, room: number): string => {
    let cut = text.trim();

    while (
      cut.length > 1 &&
      context.measureText(cut === text.trim() ? cut : `${cut}…`).width > room
    ) {
      cut = cut.slice(0, -1);
    }

    return cut === text.trim() ? cut : `${cut.trimEnd()}…`;
  };

  context.fillStyle = colours.paper;
  context.fillRect(0, 0, width, height);
  context.strokeStyle = colours.sage;
  context.lineWidth = 2;
  context.textBaseline = "middle";

  columns.forEach(({ name, x, width: across }, index) => {
    context.fillStyle = colours.leaf;
    context.font = `bold 20px ${font}`;
    context.textAlign = "center";
    context.fillText(oneLine(name, across - 8), x + across / 2, header / 2);

    if (index > 0) {
      context.beginPath();
      context.moveTo(x, 6);
      context.lineTo(x, height - 6);
      context.stroke();
    }
  });
  context.beginPath();
  context.moveTo(6, header);
  context.lineTo(width - 6, header);
  context.stroke();

  lanes.forEach(({ name, y, height: down }, index) => {
    context.fillStyle = colours.leaf;
    context.font = `15px ${font}`;
    context.textAlign = "left";
    context.fillText(oneLine(name, gutter - 10), 6, y + down / 2);

    if (index > 0) {
      context.beginPath();
      context.moveTo(6, y);
      context.lineTo(width - 6, y);
      context.stroke();
    }
  });

  cells.forEach(({ x, y, width: across, column, cards, more }) => {
    const noteWidth = across - padding * 2;

    context.font = `14px ${font}`;
    context.textAlign = "left";
    cards.forEach(({ title, taken }, index) => {
      const top = y + padding + index * (cardHeight + gap);

      context.fillStyle = noteColours[column % noteColours.length];
      context.fillRect(x + padding, top, noteWidth, cardHeight);
      context.fillStyle = colours.leaf;

      if (taken) {
        context.beginPath();
        context.arc(x + noteWidth, top + 7, 4, 0, Math.PI * 2);
        context.fill();
      }

      context.fillText(
        oneLine(title, noteWidth - (taken ? 24 : 12)),
        x + padding + 5,
        top + cardHeight / 2 + 1,
      );
    });

    if (more > 0) {
      context.fillStyle = colours.leaf;
      context.fillText(
        `+${more} more`,
        x + padding + 5,
        y + padding + cards.length * (cardHeight + gap) + cardHeight / 2,
      );
    }
  });

  const texture = new CanvasTexture(canvas);

  texture.colorSpace = SRGBColorSpace;

  return texture;
};

/**
 * A board's face drawn as a texture, redrawn only when the board changes,
 * and let go of when it's no longer shown. Where there's no canvas to draw
 * on, it gives `null` and the face stays blank.
 */
export const useBoardTexture = (board: Board): CanvasTexture | null => {
  const drawn = JSON.stringify(board);
  const texture = useMemo(() => drawBoard(boardPicture(JSON.parse(drawn) as Board)), [drawn]);

  useEffect(() => () => texture?.dispose(), [texture]);

  return texture;
};
