import { CircleCheck, CircleX, TriangleAlert } from "lucide-react";

import type { BlockData } from "@punktown/crib/views";

import { clockTime, dateOf } from "../words";

import "./departuresBlock.css";

type Service = BlockData<"departures">["services"][number];

const leavesAt = (service: Service): Date => dateOf(service.expected ?? service.due);

const minutesLate = (service: Service): number => {
  return Math.round((leavesAt(service).getTime() - dateOf(service.due).getTime()) / 60_000);
};

const statusOf = (service: Service) => {
  if (service.cancelled) {
    return { state: "bad", words: "Cancelled", Icon: CircleX } as const;
  }

  const late = minutesLate(service);

  return late > 0
    ? ({
        state: "warn",
        words: `Expected ${clockTime(leavesAt(service))}`,
        Icon: TriangleAlert,
      } as const)
    : ({ state: "good", words: "On time", Icon: CircleCheck } as const);
};

const Status = ({ service }: { service: Service }) => {
  const { state, words, Icon } = statusOf(service);

  return (
    <span className="view-status" data-state={state}>
      <Icon aria-hidden size={15} />
      {words}
    </span>
  );
};

const waitWords = (leaves: Date, now: Date): string => {
  const minutes = Math.max(0, Math.round((leaves.getTime() - now.getTime()) / 60_000));

  return minutes === 0 ? "Leaving now" : `Leaves in ${minutes} min`;
};

/** Trains, buses, flights or ferries: the next to leave large, then the rest in order. */
export const DeparturesBlock = ({ data, now }: { data: BlockData<"departures">; now: Date }) => {
  const coming = data.services.filter((service) => leavesAt(service) >= now || service.cancelled);
  const next = coming.find(({ cancelled }) => !cancelled);

  if (!next) {
    return <p className="view-nothing">Nothing more leaves {data.from} today.</p>;
  }

  return (
    <div className="view-departures">
      <div className="view-departures__next">
        <time>{clockTime(dateOf(next.due))}</time>
        <div>
          <p>{next.destination}</p>
          <p>
            {waitWords(leavesAt(next), now)}
            {next.note && `, ${next.note}`}
          </p>
        </div>
        {next.platform && (
          <p className="view-departures__platform">
            Platform <b>{next.platform}</b>
          </p>
        )}
      </div>
      <table>
        <thead>
          <tr>
            <th scope="col">Due</th>
            <th scope="col">Destination</th>
            <th scope="col">Platform</th>
            <th scope="col">Status</th>
          </tr>
        </thead>
        <tbody>
          {coming.map((service) => (
            <tr
              data-cancelled={service.cancelled || undefined}
              key={`${service.due} ${service.destination}`}
            >
              <td>
                <time>{clockTime(dateOf(service.due))}</time>
              </td>
              <td>
                <b>{service.destination}</b>
                {service.note && <small>{service.note}</small>}
              </td>
              <td>{service.cancelled ? "–" : (service.platform ?? "–")}</td>
              <td>
                <Status service={service} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
