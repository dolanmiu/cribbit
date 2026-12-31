import type { BlockData } from "@punktown/crib/views";

import { useWidth } from "../useWidth";
import { dateOf } from "../words";
import { skyIconAt, skyName } from "./skyIcons";

type Hour = BlockData<"weather">["hours"][number];

const height = 74;
const inset = 26;

/** The day's temperature as one line, with the sky and the chance of rain along it. */
export const HourCurve = ({ hours }: { hours: readonly Hour[] }) => {
  const [ref, width] = useWidth<HTMLDivElement>();
  const every = Math.max(1, Math.ceil(hours.length / Math.max(3, Math.floor(width / 64))));
  const shown = hours.filter((_, index) => index % every === 0);
  const temperatures = shown.map(({ temperature }) => temperature);
  const low = Math.min(...temperatures);
  const span = Math.max(1, Math.max(...temperatures) - low);
  const slot = width / Math.max(1, shown.length);
  const xOf = (index: number): number => slot * (index + 0.5);
  const yOf = (value: number): number => height - 8 - ((value - low) / span) * (height - 8 - inset);

  return (
    <div className="view-hours" ref={ref}>
      <svg aria-hidden height={height} width={width}>
        <polyline
          points={shown.map((hour, index) => `${xOf(index)},${yOf(hour.temperature)}`).join(" ")}
        />
        {shown.map((hour, index) => (
          <g key={hour.at}>
            <circle cx={xOf(index)} cy={yOf(hour.temperature)} r={3.5} />
            <text textAnchor="middle" x={xOf(index)} y={yOf(hour.temperature) - 10}>
              {Math.round(hour.temperature)}°
            </text>
          </g>
        ))}
      </svg>
      <ol style={{ gridTemplateColumns: `repeat(${shown.length}, minmax(0, 1fr))` }}>
        {shown.map((hour, index) => {
          const at = dateOf(hour.at);
          const Icon = skyIconAt(hour.sky, at);

          return (
            <li key={hour.at}>
              <Icon aria-label={skyName(hour.sky)} role="img" size={18} strokeWidth={1.6} />
              <span>{(hour.rain ?? 0) >= 20 ? `${hour.rain}%` : " "}</span>
              <time>{index === 0 ? "Now" : `${String(at.getHours()).padStart(2, "0")}:00`}</time>
            </li>
          );
        })}
      </ol>
    </div>
  );
};
