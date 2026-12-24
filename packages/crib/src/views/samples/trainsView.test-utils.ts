import type { ViewDraft } from "../viewSpec";
import { minutesFrom } from "./sampleDates.test-utils";

type Row = readonly [
  due: number,
  late: number | null,
  to: string,
  platform: string,
  by: string,
  via?: string,
];

const services: readonly Row[] = [
  [7, 0, "London Waterloo", "2", "South Western", "Clapham Junction"],
  [16, 0, "Portsmouth Harbour", "4", "South Western", "Haslemere"],
  [22, 9, "London Waterloo", "2", "South Western", "Woking"],
  [31, 0, "Reading", "6", "Great Western", "Wokingham"],
  [38, null, "Gatwick Airport", "8", "Great Western", "Redhill"],
  [44, 0, "London Waterloo", "2", "South Western", "Clapham Junction"],
  [57, 4, "Alton", "5", "South Western", "Aldershot"],
  [68, 0, "London Waterloo", "1", "South Western", "Woking"],
  [75, 0, "Portsmouth Harbour", "4", "South Western", "Haslemere"],
  [83, 0, "Reading", "6", "Great Western", "Wokingham"],
];

/** A rail service's answer: "On time", "Cancelled" or a new time, all in one field. */
export const trainsAnswers = (now: Date) => ({
  departures: {
    locationName: "Guildford",
    trainServices: services.map(([due, late, locationName, platform, operator, via]) => ({
      std: minutesFrom(now, due),
      etd: late === null ? "Cancelled" : late === 0 ? "On time" : minutesFrom(now, due + late),
      platform,
      operator,
      destination: [{ locationName, via }],
      cancelReason: late === null ? "A shortage of train crew" : undefined,
    })),
  },
});

export const trainsSpec: ViewDraft = {
  title: "Trains from Guildford",
  everyMinutes: 1,
  sources: {
    departures: {
      plugin: "National Rail",
      tool: "get_departures",
      arguments: { station: "GLD", rows: 10 },
    },
  },
  blocks: [
    {
      kind: "departures",
      data: `{
  "from": departures.locationName,
  "services": departures.trainServices.{
    "due": std,
    "expected": etd in ["On time", "Cancelled"] ? std : etd,
    "destination": destination[0].locationName,
    "platform": platform,
    "operator": operator,
    "cancelled": etd = "Cancelled",
    "note": cancelReason ? cancelReason : "via " & destination[0].via
  }
}`,
    },
  ],
};
