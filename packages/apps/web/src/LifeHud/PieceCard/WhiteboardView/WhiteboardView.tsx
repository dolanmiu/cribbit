import { type Sheet, sheetsIn } from "@punktown/crib";

import { useMermaid } from "../../../mermaid/useMermaid";

import "./whiteboardView.css";

/** One diagram, drawn by Mermaid, or its source when Mermaid can't draw it. */
const Diagram = ({ diagram }: { readonly diagram: Sheet }) => {
  const drawing = useMermaid(diagram.text);

  return (
    <figure className="whiteboard-view__diagram">
      <figcaption className="whiteboard-view__title">{diagram.title}</figcaption>
      {drawing.kind === "drawn" ? (
        <div
          aria-label={`Diagram: ${diagram.title}`}
          className="whiteboard-view__drawing"
          // Mermaid wrote it at its strictest, with scripts and links left out.
          dangerouslySetInnerHTML={{ __html: drawing.svg }}
          role="img"
        />
      ) : drawing.kind === "failed" ? (
        <>
          <p className="whiteboard-view__note">Mermaid couldn't draw this one:</p>
          <pre className="whiteboard-view__source">{diagram.text}</pre>
        </>
      ) : (
        <p className="whiteboard-view__note">Drawing…</p>
      )}
    </figure>
  );
};

/**
 * A whiteboard's diagrams, each drawn in full, since the meadow shows only
 * the newest, small. Agents draw them in Mermaid; the household reads them.
 */
export const WhiteboardView = ({
  furnitureId,
  sheets,
}: {
  readonly furnitureId: string;
  readonly sheets: readonly Sheet[];
}) => {
  const diagrams = sheetsIn(furnitureId, sheets);

  return (
    <div className="whiteboard-view">
      {diagrams.length === 0 ? (
        <p className="whiteboard-view__note">Nothing drawn yet.</p>
      ) : (
        diagrams.map((diagram) => <Diagram diagram={diagram} key={diagram.id} />)
      )}
    </div>
  );
};
