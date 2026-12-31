import { useEffect, useRef } from "react";

import { statusLabelOf, statusToneOf } from "@punktown/core/domain";
import { CritterPortrait } from "@punktown/core/ui/critters/CritterPortrait";
import { hireStanding, type QueuedTask, type StoredHire, workBetween } from "@punktown/crib";

import type { Critter, Household } from "../../../critters/critter";
import { chartLayout, type ChartSpot } from "../chartLayout";

import "./chartWeb.css";

type ChartWebProps = {
  readonly household: Household;
  readonly hires: readonly StoredHire[];
  /** The crib's work, whose parts show which lines have some going down them now. */
  readonly tasks: readonly QueuedTask[];
  /** The critter whose jobs and team are shown beside the chart. */
  readonly chosen: string;
  readonly onChoose: (critterId: string) => void;
};

/** How big the chart is drawn, in rems: a critter's card, and how far apart they and their rows are. */
const card = { width: 8.75, height: 3.1 };
const apart = { across: 9.5, down: 5.7 };

/** Whether `critterId` is on either end of `hire`. */
const isOf = ({ manager, hired }: StoredHire, critterId: string): boolean =>
  manager === critterId || hired === critterId;

const topOf = ({ across, row }: ChartSpot) => ({ x: across * apart.across, y: row * apart.down });

/**
 * A hire's line, from the bottom of the manager to the top of the critter,
 * passing straight between the others in any row on its way.
 */
const lineThrough = (path: readonly ChartSpot[]): string => {
  const [from, ...rest] = path.map(topOf);

  return rest.reduce(
    ({ drawn, last }, spot, index) => {
      const middle = (last.y + card.height + spot.y) / 2;
      const curve = `C ${last.x} ${middle} ${spot.x} ${middle} ${spot.x} ${spot.y}`;
      const past = index === rest.length - 1 ? "" : ` V ${spot.y + card.height}`;

      return { drawn: `${drawn} ${curve}${past}`, last: spot };
    },
    { drawn: `M ${from.x} ${from.y + card.height}`, last: from },
  ).drawn;
};

const ChartCritter = ({
  critter,
  chosen,
  onChoose,
}: {
  readonly critter: Critter;
  readonly chosen: boolean;
  readonly onChoose: (critterId: string) => void;
}) => (
  <button
    aria-pressed={chosen}
    className="chart-critter"
    data-status={statusToneOf(critter)}
    onClick={() => onChoose(critter.id)}
    type="button"
  >
    <span className="chart-critter__portrait">
      <CritterPortrait species={critter.species} />
    </span>
    <span className="chart-critter__name">{critter.name}</span>
    <span className="chart-critter__status">{statusLabelOf(critter)}</span>
  </button>
);

/**
 * Who works for whom, drawn: each manager over its team, however many
 * managers a critter has and however deep the teams go. The chosen critter's
 * own lines stand out, a line with work going down it now is green, and an
 * offer nobody has settled yet is dashed. Those with neither a manager nor a
 * team wait underneath, to be given one.
 */
export const ChartWeb = ({ household, hires, tasks, chosen, onChoose }: ChartWebProps) => {
  const chart = chartLayout(
    household.map(({ id }) => id),
    hires,
  );
  const isBusy = ({ manager, hired }: StoredHire): boolean =>
    workBetween({ tasks }, manager, hired).length > 0;
  const size = {
    width: chart.across * apart.across,
    height: Math.max(0, chart.rows - 1) * apart.down + card.height,
  };
  const web = useRef<HTMLDivElement>(null);

  // A household can outgrow a phone, and whoever's picked should be in sight however it was done.
  useEffect(() => {
    web.current
      ?.querySelector('[aria-pressed="true"]')
      ?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }, [chosen]);

  const critterOf = (id: string) => household.find((critter) => critter.id === id);
  const critterAt = (id: string) => {
    const critter = critterOf(id);

    return (
      critter !== undefined && (
        <ChartCritter chosen={id === chosen} critter={critter} onChoose={onChoose} />
      )
    );
  };

  return (
    <div className="chart-web" ref={web}>
      {chart.rows > 0 && (
        // It scrolls when the household outgrows it, so it must be reachable by keyboard.
        <div aria-label="The chart" className="chart-web__scroll" role="region" tabIndex={0}>
          <div
            className="chart-web__sheet"
            style={{ width: `${size.width}rem`, height: `${size.height}rem` }}
          >
            <svg aria-hidden="true" viewBox={`0 0 ${size.width} ${size.height}`}>
              {[...chart.lines]
                // The chosen critter's lines go on last, over any they cross.
                .sort((a, b) => Number(isOf(a.hire, chosen)) - Number(isOf(b.hire, chosen)))
                .map(({ hire, path }) => (
                  <path
                    className="chart-web__line"
                    d={lineThrough(path)}
                    data-busy={isBusy(hire) || undefined}
                    data-chosen={isOf(hire, chosen) || undefined}
                    data-standing={hireStanding(hire)}
                    key={`${hire.manager} ${hire.hired}`}
                  />
                ))}
            </svg>
            <ul aria-label="Managers and their teams" className="chart-web__critters">
              {chart.critters.map((spot) => (
                <li
                  key={spot.id}
                  style={{
                    left: `${topOf(spot).x - card.width / 2}rem`,
                    top: `${topOf(spot).y}rem`,
                    width: `${card.width}rem`,
                    height: `${card.height}rem`,
                  }}
                >
                  {critterAt(spot.id)}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
      {chart.lines.some(({ hire }) => hireStanding(hire) === "offered") && (
        <p className="chart-web__key">A dashed line is an offer they haven't both agreed to yet.</p>
      )}
      {chart.lines.some(({ hire }) => isBusy(hire)) && (
        <p className="chart-web__key">A green line has work going down it now.</p>
      )}
      {chart.alone.length > 0 && (
        <section aria-labelledby="chart-alone" className="chart-web__alone">
          <h3 id="chart-alone">On their own</h3>
          {chart.rows === 0 && (
            <p>Nobody works for anyone yet. Pick a critter, then suggest who could work for it.</p>
          )}
          <ul>
            {chart.alone.map((id) => (
              <li key={id}>{critterAt(id)}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};
