import { describe, expect, it } from "vitest";

import { diagramProblem } from "./diagrams";

describe("diagramProblem", () => {
  it("draws a diagram of a kind Mermaid knows, past front matter and comments", () => {
    expect(diagramProblem({ title: "Flow", mermaid: "flowchart LR\n  A --> B" })).toBeNull();
    expect(
      diagramProblem({
        title: "Flow",
        mermaid: "---\ntitle: Deploys\n---\n%% the release\nsequenceDiagram\n  A->>B: hi",
      }),
    ).toBeNull();
  });

  it("asks for Mermaid, a kind it knows, and a title", () => {
    expect(diagramProblem({ title: "Flow", mermaid: "  \n" })).toBe(
      "Write the diagram in Mermaid, such as flowchart LR then its nodes and arrows.",
    );
    expect(diagramProblem({ title: "Flow", mermaid: "flow LR\n A --> B" })).toBe(
      'Start the diagram with its kind, such as flowchart, sequenceDiagram or erDiagram, not "flow".',
    );
    expect(diagramProblem({ title: "", mermaid: 'pie\n "a": 1' })).toBe(
      "Give it a title of 1 to 200 characters.",
    );
  });
});
