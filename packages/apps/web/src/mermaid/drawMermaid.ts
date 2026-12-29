import type { Mermaid } from "mermaid";

import { furnitureLettering } from "../FurnitureModel/palette";

/**
 * Mermaid, loaded the first time a diagram is drawn: it's large, and only a
 * crib with a whiteboard needs it. Diagrams come from agents, so it runs at
 * its strictest, where links to other sites are left out. Its labels are plain
 * SVG text, so a drawing can be painted onto the whiteboard in the meadow as
 * well as shown in its card. An SVG painted onto a canvas has no stylesheet to
 * read, so it names its colours itself: Almanac's ink, navy and pale ground.
 */
let loaded: Promise<Mermaid> | null = null;

const mermaidLoaded = (): Promise<Mermaid> => {
  loaded ??= import("mermaid").then(({ default: mermaid }) => {
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: "stricter",
      theme: "base",
      themeVariables: {
        fontFamily: furnitureLettering,
        primaryColor: "#eef2f8",
        primaryBorderColor: "#1d2f55",
        primaryTextColor: "#17233b",
        lineColor: "#56637c",
        secondaryColor: "#ffffff",
        tertiaryColor: "#f1f4f8",
        edgeLabelBackground: "#ffffff",
      },
    });

    return mermaid;
  });

  return loaded;
};

/** Mermaid draws one diagram at a time, so each waits for the last. */
let queue: Promise<unknown> = Promise.resolve();
let drawn = 0;

/**
 * `source` drawn as an SVG document, or a rejection when Mermaid can't make
 * sense of it. Whatever an agent wrote, scripts and links are left out.
 */
export const drawMermaid = (source: string): Promise<string> => {
  const drawing = queue.then(async () => {
    const mermaid = await mermaidLoaded();
    const { svg } = await mermaid.render(`mermaid-drawing-${(drawn += 1)}`, source);

    return svg;
  });

  queue = drawing.catch(() => undefined);

  return drawing;
};
