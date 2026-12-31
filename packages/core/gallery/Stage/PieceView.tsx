import { useCallback, useEffect, useState } from "react";

import { chatPage } from "@punktown/crib/testing/sampleViews";
import { readView } from "@punktown/crib/views";

import type { FetchOlder } from "../../src/ui/views/ChatBlock/ChatBlock";
import { ViewBlocks } from "../../src/ui/views/ViewBlocks";
import { ViewFrame } from "../../src/ui/views/ViewFrame/ViewFrame";
import { type SampleName, useSampleView } from "../useSampleView";

/** The time, moving, so freshness and departures count down as they would. */
const useNow = (): Date => {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const ticking = setInterval(() => setNow(new Date()), 10_000);

    return () => clearInterval(ticking);
  }, []);

  return now;
};

/** One piece of furniture's view, with its recipe a click behind it. */
export const PieceView = ({ name, onClose }: { name: SampleName; onClose: () => void }) => {
  const view = useSampleView(name);
  const [showsRecipe, setShowsRecipe] = useState(false);
  const now = useNow();
  const [source] = Object.values(view.spec.sources);
  const { spec } = view;
  const fetchOlder = useCallback<FetchOlder>(
    async (older) => {
      // A pause like a real service's, so the loading line is seen.
      await new Promise((resolve) => {
        setTimeout(resolve, 500);
      });

      const reading = await readView(spec, { history: chatPage(new Date(), Number(older)) });

      if (reading.state === "read" && reading.blocks[0].kind === "chat") {
        return reading.blocks[0].data;
      }

      throw new Error("That page of the chat could not be read");
    },
    [spec],
  );

  return (
    <ViewFrame
      builder="Pip"
      everyMinutes={spec.everyMinutes}
      extra={
        <span className="stage__extra">
          <button
            aria-pressed={showsRecipe}
            className="view-link"
            onClick={() => setShowsRecipe(!showsRecipe)}
            type="button"
          >
            {showsRecipe ? "Show the view" : "Show the recipe"}
          </button>
          {!view.hasChanged && (
            <button className="view-link" onClick={view.change} type="button">
              Try breaking it
            </button>
          )}
        </span>
      }
      from={source.plugin}
      now={now}
      onClose={onClose}
      onFix={view.fix}
      onRebuild={view.rebuild}
      onRefresh={view.refresh}
      readAt={view.readAt}
      state={view.state}
      title={spec.title}
    >
      {showsRecipe ? (
        <div className="stage__recipe">
          <section>
            <h3>The saved recipe</h3>
            <pre tabIndex={0}>{recipeWords(spec)}</pre>
          </section>
          <section>
            <h3>What {source.plugin} answered</h3>
            <pre tabIndex={0}>{JSON.stringify(view.answers, null, 2).slice(0, 6000)}</pre>
          </section>
        </div>
      ) : (
        <ViewBlocks fetchOlder={fetchOlder} now={now} readings={view.readings} spec={spec} />
      )}
    </ViewFrame>
  );
};

/** The recipe laid out to read: its settings, then each block's expression on lines of its own. */
const recipeWords = (spec: ReturnType<typeof useSampleView>["spec"]): string => {
  const { blocks, ...rest } = spec;

  return [
    JSON.stringify(rest, null, 2),
    ...blocks.map(({ data, ...block }) => `${JSON.stringify(block, null, 2)}\n\ndata:\n${data}`),
  ].join("\n\n");
};
