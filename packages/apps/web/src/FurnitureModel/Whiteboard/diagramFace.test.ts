import { describe, expect, it } from "vitest";

import { sizedSvg } from "./diagramFace";

describe("a diagram's size on the whiteboard", () => {
  it("comes from its view box, and leaves the colours Mermaid named in its style", () => {
    const drawing = new DOMParser().parseFromString(
      sizedSvg(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-50 -10 450 218" width="100%" ' +
          'style="max-width:450px;--_p:#eef2f8"><rect fill="var(--_p)"/></svg>',
      ),
      "image/svg+xml",
    ).documentElement;

    expect(drawing.getAttribute("width")).toBe("450");
    expect(drawing.getAttribute("height")).toBe("218");
    expect(drawing.getAttribute("style")).toMatch(/^--_p:\s*#eef2f8;?$/);
  });

  it("is left alone when there's no view box to size it by", () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="100%"></svg>';

    expect(sizedSvg(svg)).toBe(svg);
  });
});
