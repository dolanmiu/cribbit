import { sheetProblem } from "./sheets";

/**
 * The kinds of diagram Mermaid draws, by the word its source starts with.
 * An agent's diagram is checked against them before it's drawn, so a typo
 * in the first line is put right by the agent rather than shown broken.
 */
export const mermaidKinds = [
  "flowchart",
  "graph",
  "sequenceDiagram",
  "classDiagram",
  "classDiagram-v2",
  "stateDiagram",
  "stateDiagram-v2",
  "erDiagram",
  "journey",
  "gantt",
  "pie",
  "quadrantChart",
  "requirementDiagram",
  "gitGraph",
  "C4Context",
  "C4Container",
  "C4Component",
  "C4Dynamic",
  "C4Deployment",
  "mindmap",
  "timeline",
  "sankey-beta",
  "xychart-beta",
  "block-beta",
  "packet-beta",
  "kanban",
  "architecture-beta",
] as const;

/**
 * The word a Mermaid source starts with, past any front matter between `---`
 * lines and any `%%` comments, or `null` if it has none.
 */
const firstWord = (mermaid: string): string | null => {
  const lines = mermaid.split("\n").map((line) => line.trim());
  const frontMatterEnd = lines[0] === "---" ? lines.indexOf("---", 1) : -1;
  const body = lines.slice(frontMatterEnd + 1);
  const first = body.find((line) => line.length > 0 && !line.startsWith("%%"));

  return first?.split(/\s+/)[0] ?? null;
};

/**
 * What's wrong with a diagram an agent draws, or `null` if nothing is, in a
 * sentence it can act on. It checks only the title and the kind of diagram:
 * the browser draws the rest, showing the source if Mermaid can't.
 */
export const diagramProblem = ({
  title,
  mermaid,
}: {
  title: string;
  mermaid: string;
}): string | null => {
  const word = firstWord(mermaid);

  if (word === null) {
    return "Write the diagram in Mermaid, such as flowchart LR then its nodes and arrows.";
  }

  return (
    sheetProblem({ title, text: mermaid }) ??
    ((mermaidKinds as readonly string[]).includes(word)
      ? null
      : `Start the diagram with its kind, such as flowchart, sequenceDiagram or erDiagram, not "${word}".`)
  );
};
