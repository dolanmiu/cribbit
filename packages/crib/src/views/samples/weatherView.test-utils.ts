import type { ViewDraft } from "../viewSpec";
import { dayFrom, minutesFrom } from "./sampleDates.test-utils";

const hourly = [
  [9, 2, 5],
  [10, 2, 5],
  [11, 3, 10],
  [11, 3, 20],
  [12, 61, 55],
  [11, 63, 80],
  [10, 63, 85],
  [10, 61, 60],
  [9, 3, 30],
  [9, 3, 15],
  [8, 2, 10],
  [7, 1, 5],
  [7, 0, 0],
  [6, 0, 0],
  [6, 0, 0],
  [5, 45, 0],
  [5, 45, 0],
  [4, 45, 5],
  [4, 3, 5],
  [5, 3, 5],
  [6, 2, 5],
  [8, 1, 0],
  [9, 1, 0],
  [10, 2, 5],
] as const;

const daily = [
  [12, 4, 63, 85],
  [11, 4, 2, 10],
  [9, 2, 3, 20],
  [7, 1, 71, 60],
  [6, -1, 1, 5],
  [8, 2, 61, 70],
  [10, 5, 3, 25],
] as const;

const onTheHour = (now: Date): Date => new Date(new Date(now).setMinutes(0, 0, 0));

/** A weather service's answer: long lists side by side, and the sky as a code. */
export const weatherAnswers = (now: Date) => ({
  forecast: {
    location: { name: "Guildford" },
    current: {
      temperature_2m: 9.4,
      apparent_temperature: 6.8,
      weather_code: 2,
      wind_speed_10m: 14,
      relative_humidity_2m: 78,
    },
    hourly: {
      time: hourly.map((_, hour) => minutesFrom(onTheHour(now), hour * 60)),
      temperature_2m: hourly.map(([temperature]) => temperature),
      weather_code: hourly.map(([, code]) => code),
      precipitation_probability: hourly.map(([, , rain]) => rain),
    },
    daily: {
      time: daily.map((_, day) => dayFrom(now, day)),
      temperature_2m_max: daily.map(([high]) => high),
      temperature_2m_min: daily.map(([, low]) => low),
      weather_code: daily.map(([, , code]) => code),
      precipitation_probability_max: daily.map(([, , , rain]) => rain),
    },
  },
});

export const weatherSpec: ViewDraft = {
  title: "Weather at home",
  everyMinutes: 30,
  sources: {
    forecast: {
      plugin: "Open-Meteo",
      tool: "get_forecast",
      arguments: { place: "Guildford", days: 7 },
    },
  },
  blocks: [
    {
      kind: "weather",
      data: `(
  $sky := function($code) {
    $code = 0 ? "clear" : $code <= 2 ? "partly cloudy" : $code = 3 ? "cloudy" :
    $code < 50 ? "fog" : $code < 60 ? "drizzle" : $code < 70 ? "rain" :
    $code < 80 ? "snow" : $code < 90 ? "rain" : "storm"
  };
  $hourly := forecast.hourly;
  $daily := forecast.daily;
  {
    "place": forecast.location.name,
    "now": {
      "temperature": forecast.current.temperature_2m,
      "feelsLike": forecast.current.apparent_temperature,
      "sky": $sky(forecast.current.weather_code),
      "wind": forecast.current.wind_speed_10m & " mph",
      "humidity": forecast.current.relative_humidity_2m
    },
    "hours": $map($hourly.time, function($at, $i) { {
      "at": $at,
      "temperature": $hourly.temperature_2m[$i],
      "sky": $sky($hourly.weather_code[$i]),
      "rain": $hourly.precipitation_probability[$i]
    } }),
    "days": $map($daily.time, function($date, $i) { {
      "date": $date,
      "high": $daily.temperature_2m_max[$i],
      "low": $daily.temperature_2m_min[$i],
      "sky": $sky($daily.weather_code[$i]),
      "rain": $daily.precipitation_probability_max[$i]
    } })
  }
)`,
    },
  ],
};
