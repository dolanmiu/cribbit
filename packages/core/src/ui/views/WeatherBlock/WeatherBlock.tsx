import { Droplets, Umbrella, Wind } from "lucide-react";
import type { CSSProperties } from "react";

import type { BlockData } from "@punktown/crib/views";

import { dateOf, dayOf } from "../words";
import { HourCurve } from "./HourCurve";
import { skyIconAt, skyName } from "./skyIcons";

import "./weatherBlock.css";

type Weather = BlockData<"weather">;

const degrees = (value: number): string => `${Math.round(value)}°`;

const Days = ({ days, now }: { days: Weather["days"]; now: Date }) => {
  const coldest = Math.min(...days.map(({ low }) => low));
  const span = Math.max(1, Math.max(...days.map(({ high }) => high)) - coldest);

  return (
    <ol className="view-weather__days">
      {days.map((day) => {
        const Icon = skyIconAt(day.sky);
        const date = dateOf(day.date);

        return (
          <li key={day.date}>
            <b>
              {dayOf(date) === dayOf(now)
                ? "Today"
                : date.toLocaleDateString(undefined, { weekday: "short" })}
            </b>
            <Icon aria-label={skyName(day.sky)} role="img" size={20} strokeWidth={1.6} />
            <span className="view-weather__rain">
              {day.rain !== undefined && day.rain >= 20 && (
                <>
                  <Umbrella aria-label="Chance of rain" role="img" size={13} /> {day.rain}%
                </>
              )}
            </span>
            <span>{degrees(day.low)}</span>
            <i
              aria-hidden
              style={
                {
                  "--from": (day.low - coldest) / span,
                  "--to": (day.high - coldest) / span,
                } as CSSProperties
              }
            />
            <span>{degrees(day.high)}</span>
          </li>
        );
      })}
    </ol>
  );
};

/** The weather now, through the day and over the days to come. */
export const WeatherBlock = ({ data, now }: { data: Weather; now: Date }) => {
  const Icon = skyIconAt(data.now.sky, now);

  return (
    <div className="view-weather">
      <div className="view-weather__sky" data-sky={data.now.sky}>
        <div className="view-weather__now">
          <Icon aria-hidden size={72} strokeWidth={1.25} />
          <p className="view-weather__degrees">{degrees(data.now.temperature)}</p>
          <div>
            <p className="view-weather__words">{skyName(data.now.sky)}</p>
            <p>
              {data.place}
              {data.now.feelsLike !== undefined && `, feels like ${degrees(data.now.feelsLike)}`}
            </p>
          </div>
          <ul>
            {data.now.wind && (
              <li>
                <Wind aria-label="Wind" role="img" size={16} /> {data.now.wind}
              </li>
            )}
            {data.now.humidity !== undefined && (
              <li>
                <Droplets aria-label="Humidity" role="img" size={16} /> {data.now.humidity}%
              </li>
            )}
          </ul>
        </div>
        {data.hours.length > 1 && <HourCurve hours={data.hours} />}
      </div>
      {data.days.length > 0 && <Days days={data.days} now={now} />}
    </div>
  );
};
