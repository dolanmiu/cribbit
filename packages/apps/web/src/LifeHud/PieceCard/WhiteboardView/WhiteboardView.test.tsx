import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { Sheet } from "@punktown/crib";

import { WhiteboardView } from "./WhiteboardView";

vi.mock("../../../mermaid/drawMermaid", () => ({
  drawMermaid: async (source: string) => {
    if (source.startsWith("flowchart")) {
      return '<svg xmlns="http://www.w3.org/2000/svg"><text>drawn</text></svg>';
    }

    throw new Error("Parse error");
  },
}));

const diagram = (id: string, title: string, text: string): Sheet => ({
  id,
  furnitureId: "board",
  title,
  text,
  keptIn: null,
  critterId: "pip",
  writtenAtMs: 1,
});

describe("WhiteboardView", () => {
  it("draws each diagram, and shows the source of one Mermaid can't draw", async () => {
    render(
      <WhiteboardView
        furnitureId="board"
        sheets={[
          diagram("d1", "How it fits", "flowchart LR\n  Web --> Firestore"),
          diagram("d2", "Broken", "sequenceDiagram\n  A->>"),
          { ...diagram("n1", "Elsewhere", "flowchart LR"), furnitureId: "other" },
        ]}
      />,
    );

    expect(await screen.findByRole("img", { name: "Diagram: How it fits" })).toHaveTextContent(
      "drawn",
    );
    expect(await screen.findByText("Mermaid couldn't draw this one:")).toBeInTheDocument();
    expect(screen.getByText(/A->>/)).toBeInTheDocument();
    expect(screen.queryByText("Elsewhere")).not.toBeInTheDocument();
  });

  it("says a whiteboard nobody has drawn on is blank", () => {
    render(<WhiteboardView furnitureId="board" sheets={[]} />);

    expect(screen.getByText("Nothing drawn yet.")).toBeInTheDocument();
  });
});
