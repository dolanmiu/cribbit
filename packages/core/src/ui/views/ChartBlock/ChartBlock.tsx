import { useState } from "react";

import type { BlockData, Format } from "@punktown/crib/views";

import { placeName, written } from "../words";
import { Plot } from "./Plot";
import { Ranking } from "./Ranking";
import { placesOf, valueAt } from "./scale";

import "./chartBlock.css";

type ChartProps = {
  data: BlockData<"chart">;
  form?: "line" | "columns" | "ranking";
  format?: Format;
  currency?: string;
  title?: string;
};

/** Amounts over time or against each other, always on one scale, and always as a table too. */
export const ChartBlock = ({
  data,
  form = "line",
  format = "number",
  currency,
  title,
}: ChartProps) => {
  const [asTable, setAsTable] = useState(false);
  const write = (value: number | undefined) => written(value, format, currency);

  return (
    <div className="view-chart">
      <div className="view-chart__head">
        {title && <h3 className="view-block__title">{title}</h3>}
        <button
          aria-pressed={asTable}
          className="view-link"
          onClick={() => setAsTable(!asTable)}
          type="button"
        >
          {asTable ? "Chart" : "Table"}
        </button>
      </div>
      {data.series.length > 1 && !asTable && (
        <ul className="view-key">
          {data.series.map(({ name }, index) => (
            <li key={name}>
              <span className="view-key__swatch" data-hue={index + 1} />
              {name}
            </li>
          ))}
        </ul>
      )}
      {asTable ? (
        <div className="view-chart__table">
          <table>
            <thead>
              <tr>
                <th scope="col">{form === "ranking" ? "Name" : "When"}</th>
                {data.series.map(({ name }) => (
                  <th key={name} scope="col">
                    {name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {placesOf(data.series).map((place) => (
                <tr key={place}>
                  <th scope="row">{placeName(place)}</th>
                  {data.series.map((series) => (
                    <td key={series.name}>{write(valueAt(series, place))}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : form === "ranking" ? (
        <Ranking series={data.series[0]} write={write} />
      ) : (
        <Plot form={form} label={title ?? "Chart"} series={data.series} write={write} />
      )}
    </div>
  );
};
