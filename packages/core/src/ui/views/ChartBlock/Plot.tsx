import { type KeyboardEvent, type PointerEvent, useState } from "react";

import { useWidth } from "../useWidth";
import { placeName } from "../words";
import { namedPlaces, placesOf, type Series, ticksUpTo, valueAt } from "./scale";

const height = 190;
const edge = { top: 8, right: 8, bottom: 24, left: 48 };
const floor = height - edge.bottom;

type PlotProps = {
  form: "line" | "columns";
  series: readonly Series[];
  label: string;
  write: (value: number | undefined) => string;
};

/** A column with its top corners rounded and its foot square on the baseline. */
const columnPath = (x: number, top: number, width: number): string => {
  const round = Math.min(4, width / 2, floor - top);

  return `M${x} ${floor}V${top + round}q0 ${-round} ${round} ${-round}h${width - 2 * round}q${round} 0 ${round} ${round}V${floor}z`;
};

/** Lines or columns to scale, read by pointing anywhere along them or with the arrow keys. */
export const Plot = ({ form, series, label, write }: PlotProps) => {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [at, setAt] = useState<number>();
  const places = placesOf(series);
  const ticks = ticksUpTo(Math.max(0, ...series.flatMap(({ points }) => points.map(({ y }) => y))));
  const room = Math.max(1, width - edge.left - edge.right);
  const band = room / Math.max(1, places.length);
  const xOf = (index: number): number => edge.left + band * (index + 0.5);
  const yOf = (value: number): number => floor - (value / (ticks.at(-1) ?? 1)) * (floor - edge.top);
  const named = namedPlaces(places.length, room);
  const thick = Math.min(24, Math.max(2, band - 2)) / (form === "columns" ? series.length : 1);

  const point = ({ clientX, currentTarget }: PointerEvent) => {
    const from = currentTarget.getBoundingClientRect().left;
    const index = Math.floor((clientX - from - edge.left) / band);

    setAt(Math.min(places.length - 1, Math.max(0, index)));
  };
  const step = ({ key }: KeyboardEvent) => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[key];

    if (by) {
      setAt(Math.min(places.length - 1, Math.max(0, (at ?? places.length) + by)));
    }
  };

  return (
    <div
      aria-label={`${label}. Use the arrow keys to read each value.`}
      className="view-plot"
      onBlur={() => setAt(undefined)}
      onKeyDown={step}
      onPointerLeave={() => setAt(undefined)}
      onPointerMove={point}
      ref={ref}
      role="group"
      tabIndex={0}
    >
      <svg aria-hidden height={height} width={width}>
        {ticks.map((tick) => (
          <g key={tick}>
            <line
              className="view-plot__grid"
              x1={edge.left}
              x2={width - edge.right}
              y1={yOf(tick)}
              y2={yOf(tick)}
            />
            <text textAnchor="end" x={edge.left - 8} y={yOf(tick) + 4}>
              {write(tick)}
            </text>
          </g>
        ))}
        {places.map(
          (place, index) =>
            named.has(index) && (
              <text
                key={place}
                textAnchor="middle"
                x={Math.min(xOf(index), width - 22)}
                y={height - 6}
              >
                {placeName(place)}
              </text>
            ),
        )}
        {at !== undefined && form === "line" && (
          <line className="view-plot__at" x1={xOf(at)} x2={xOf(at)} y1={edge.top} y2={floor} />
        )}
        {series.map((one, which) =>
          form === "columns" ? (
            <g data-hue={which + 1} key={one.name}>
              {places.map((place, index) => {
                const value = valueAt(one, place) ?? 0;
                const x = xOf(index) + (which - series.length / 2) * thick;

                return (
                  value > 0 && (
                    <path
                      className="view-plot__column"
                      d={columnPath(
                        x,
                        yOf(value),
                        Math.max(1, thick - (series.length > 1 ? 2 : 0)),
                      )}
                      data-at={at === index || undefined}
                      key={place}
                    />
                  )
                );
              })}
            </g>
          ) : (
            <g data-hue={which + 1} key={one.name}>
              <polyline
                className="view-plot__line"
                points={places
                  .flatMap((place, index) => {
                    const value = valueAt(one, place);

                    return value === undefined ? [] : [`${xOf(index)},${yOf(value)}`];
                  })
                  .join(" ")}
              />
              {at !== undefined && (
                <circle
                  className="view-plot__dot"
                  cx={xOf(at)}
                  cy={yOf(valueAt(one, places[at]) ?? 0)}
                  r={5}
                />
              )}
            </g>
          ),
        )}
      </svg>
      {at !== undefined && (
        <div
          className="view-plot__tip"
          role="status"
          style={{ left: Math.min(Math.max(xOf(at), 60), Math.max(60, width - 60)) }}
        >
          {series.map((one, which) => (
            <p key={one.name}>
              {series.length > 1 && <span className="view-key__line" data-hue={which + 1} />}
              <b>{write(valueAt(one, places[at]))}</b> {series.length > 1 && one.name}
            </p>
          ))}
          <p>{placeName(places[at])}</p>
        </div>
      )}
    </div>
  );
};
