import { useId } from "react";

import { Badge } from "@cribbit/core/ui/components/badge";
import type { CribHosting } from "@cribbit/models";

import { useSignedIn } from "../../../account/AccountContext";
import type { CribSnapshot } from "../../../crib/cribSnapshot";
import { whereCrittersRun } from "../../../crib/runner/whereCrittersRun";

import "./cribPanel.css";

type HostingChoice = {
  readonly value: CribHosting;
  readonly name: string;
  readonly note: string;
  /** Why it can't be chosen yet, if it can't. */
  readonly unavailable?: string;
};

const hostingChoices: readonly HostingChoice[] = [
  {
    value: "local",
    name: "On your computers",
    note: "Everyone in the crib shares the work. Time only passes while someone is here.",
  },
  {
    value: "hosted",
    name: "On Cribbit's servers",
    note: "Life goes on while you're away. Needs a subscription.",
    unavailable: "Not ready yet",
  },
];

/**
 * Where the crib runs, and whose computer runs each critter right now. Only
 * the owner may choose, and hosting waits on subscriptions, so for now the
 * choice shows where things stand rather than changing it.
 */
export const CribPanel = ({ crib }: { crib: CribSnapshot }) => {
  const { account } = useSignedIn();
  const runningId = useId();
  const isOwner = crib.ownerUid === account.uid;
  const places = whereCrittersRun(crib, account.uid, Date.now());

  return (
    <div className="options-panel">
      <header className="options-panel__header">
        <h3 className="options-panel__title">Crib</h3>
        <p className="options-panel__lede">
          Where your critters run, and whose computer is running each of them.
        </p>
      </header>

      <fieldset className="crib-panel__hosting">
        <legend className="crib-panel__heading">Where it runs</legend>
        {hostingChoices.map((choice) => (
          <label className="crib-panel__choice" key={choice.value}>
            <input
              checked={crib.hosting === choice.value}
              className="crib-panel__radio"
              disabled={!isOwner || choice.unavailable !== undefined}
              name="hosting"
              readOnly
              type="radio"
              value={choice.value}
            />
            <span className="crib-panel__choice-name">{choice.name}</span>
            <span className="crib-panel__choice-note">{choice.note}</span>
            {choice.unavailable !== undefined && (
              <Badge className="crib-panel__badge" variant="outline">
                {choice.unavailable}
              </Badge>
            )}
          </label>
        ))}
        {!isOwner && <p className="options-panel__note">Only the crib's owner can change this.</p>}
      </fieldset>

      <section aria-labelledby={runningId} className="crib-panel__running">
        <h4 className="crib-panel__heading" id={runningId}>
          Running now
        </h4>
        <ul className="crib-panel__places">
          {places.map((critter) => (
            <li className="crib-panel__place" key={critter.id}>
              <span className="crib-panel__critter">{critter.name}</span>
              <span className="crib-panel__where">{critter.place}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
};
