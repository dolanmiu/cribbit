import type { ReactNode } from "react";

import type { BlockReading, ViewSpec } from "@punktown/crib/views";

import { BoardBlock } from "./BoardBlock/BoardBlock";
import { CalendarBlock } from "./CalendarBlock/CalendarBlock";
import { ChartBlock } from "./ChartBlock/ChartBlock";
import { ChatBlock, type FetchOlder } from "./ChatBlock/ChatBlock";
import { DeparturesBlock } from "./DeparturesBlock/DeparturesBlock";
import { FiguresBlock } from "./FiguresBlock/FiguresBlock";
import { ListBlock } from "./ListBlock/ListBlock";
import { TableBlock } from "./TableBlock/TableBlock";
import { WeatherBlock } from "./WeatherBlock/WeatherBlock";

import "./viewBlocks.css";

type Block = ViewSpec["blocks"][number];

export type ViewBlocksProps = {
  spec: ViewSpec;
  /** What each of the view's blocks last read, in the same order. */
  readings: readonly BlockReading[];
  now: Date;
  /** Gets the page of a chat before the oldest one held; without it, a chat ends there. */
  fetchOlder?: FetchOlder;
};

const drawBlock = (
  block: Block,
  reading: BlockReading,
  { spec, now, fetchOlder }: ViewBlocksProps,
): ReactNode => {
  const { currency } = spec;

  switch (reading.kind) {
    case "calendar":
      return <CalendarBlock data={reading.data} now={now} opens={block.opens} />;
    case "board":
      return <BoardBlock data={reading.data} now={now} />;
    case "table":
      return <TableBlock currency={currency} data={reading.data} />;
    case "chat":
      return <ChatBlock data={reading.data} fetchOlder={fetchOlder} now={now} />;
    case "departures":
      return <DeparturesBlock data={reading.data} now={now} />;
    case "weather":
      return <WeatherBlock data={reading.data} now={now} />;
    case "figures":
      return <FiguresBlock currency={currency} data={reading.data} />;
    case "chart":
      return (
        <ChartBlock
          currency={currency}
          data={reading.data}
          form={block.form}
          format={block.format}
          title={block.title}
        />
      );
    case "list":
      return <ListBlock data={reading.data} />;
  }
};

/**
 * Draws a saved view from its last reading. The same recipe always draws the
 * same way, since it names components rather than describing how they look.
 */
export const ViewBlocks = (props: ViewBlocksProps) => {
  return (
    <div className="view-blocks">
      {props.spec.blocks.map((block, index) => {
        const reading = props.readings[index];

        return (
          reading && (
            // A view's blocks never move: a new recipe is a new view.
            <section data-width={block.width} key={`${block.kind} ${block.title ?? index}`}>
              {block.title && block.kind !== "chart" && (
                <h3 className="view-block__title">{block.title}</h3>
              )}
              {drawBlock(block, reading, props)}
            </section>
          )
        );
      })}
    </div>
  );
};
