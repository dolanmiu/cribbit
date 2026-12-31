import { useEffect, useId, useState } from "react";

import { Badge } from "@punktown/core/ui/components/badge";
import type { CribHosting } from "@punktown/models";

import { useSignedIn } from "../../../account/AccountContext";
import type { CribSnapshot } from "../../../crib/cribSnapshot";
import { whereCrittersRun } from "../../../crib/runner/whereCrittersRun";
import { CribName } from "./CribName/CribName";
import { HereCheckouts } from "./HereCheckouts/HereCheckouts";
import { MergeOnAccept } from "./MergeOnAccept/MergeOnAccept";
import { TaskLimit } from "./TaskLimit/TaskLimit";
import { YourCribs } from "./YourCribs/YourCribs";

import "./cribPanel.css";

type HostingChoice = {
  readonly value: CribHosting;
  readonly name: string;
  readonly note: string;
};

const hostingChoices: readonly HostingChoice[] = [
  {
    value: "local",
    name: "On your computers",
    note: "Everyone in the town shares the work. Time only passes while someone is here.",
  },
  {
    value: "hosted",
    name: "On PunkTown's servers",
    note: "Life goes on while you're away. Needs a subscription.",
  },
];

type CribPanelProps = {
  readonly crib: CribSnapshot;
  readonly setHosting: (hosting: CribHosting) => Promise<void>;
  readonly setTaskLimit: (minutes: number | null) => Promise<void>;
  readonly setMergeOnAccept: (on: boolean) => Promise<void>;
};

/**
 * Whether the owner may host, once their account has said. Anyone else can't
 * choose at all, so their account is never asked.
 */
const useMayHost = (isOwner: boolean): boolean | null => {
  const { mayHost } = useSignedIn();
  const [may, setMay] = useState<boolean | null>(null);

  useEffect(() => {
    if (!isOwner) {
      return;
    }

    let current = true;

    mayHost().then(
      (answer) => current && setMay(answer),
      () => current && setMay(false),
    );

    return () => {
      current = false;
    };
  }, [isOwner, mayHost]);

  return may;
};

/**
 * The crib itself: its name, where it runs, how long a task may run, whether
 * accepted work is merged, whose computer runs each critter right now, the
 * checkouts the desktop app runs here, and the person's other cribs to move
 * to. Only the owner may rename it, limit its tasks, merge accepted work or
 * choose where it runs, and hosting only while their
 * subscription is active, which the rules check again. The choice shows the
 * crib as stored, so it moves when the write comes back, for every player at
 * once.
 */
export const CribPanel = ({ crib, setHosting, setTaskLimit, setMergeOnAccept }: CribPanelProps) => {
  const { account } = useSignedIn();
  const runningId = useId();
  const isOwner = crib.ownerUid === account.uid;
  const mayHost = useMayHost(isOwner);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const places = whereCrittersRun(crib, account.uid, Date.now());
  const isOpen = (choice: HostingChoice): boolean =>
    isOwner && !saving && (choice.value === "local" || mayHost === true);

  const choose = (hosting: CribHosting): void => {
    setSaving(true);
    setFailed(false);
    setHosting(hosting)
      .catch(() => setFailed(true))
      .finally(() => setSaving(false));
  };

  return (
    <div className="options-panel">
      <header className="options-panel__header">
        <h3 className="options-panel__title">Town</h3>
        <p className="options-panel__lede">
          {isOwner ? "Its name, where" : `${crib.name}: where`} your critters run, how long their
          tasks may run and what's merged, and whose computer is running each of them.
        </p>
      </header>

      {isOwner && <CribName crib={crib} />}

      <fieldset className="crib-panel__hosting">
        <legend className="crib-panel__heading">Where it runs</legend>
        {hostingChoices.map((choice) => (
          <label className="crib-panel__choice" key={choice.value}>
            <input
              checked={crib.hosting === choice.value}
              className="crib-panel__radio"
              disabled={!isOpen(choice)}
              name="hosting"
              onChange={() => choose(choice.value)}
              type="radio"
              value={choice.value}
            />
            <span className="crib-panel__choice-name">{choice.name}</span>
            <span className="crib-panel__choice-note">{choice.note}</span>
            {isOwner && choice.value === "hosted" && mayHost === false && (
              <Badge className="crib-panel__badge" variant="outline">
                Needs a subscription
              </Badge>
            )}
          </label>
        ))}
        {!isOwner && <p className="options-panel__note">Only the town's owner can change this.</p>}
        {failed && (
          <p className="options-panel__note" role="alert">
            Couldn't change where the town runs. Try again.
          </p>
        )}
      </fieldset>

      <TaskLimit crib={crib} isOwner={isOwner} setTaskLimit={setTaskLimit} />
      <MergeOnAccept crib={crib} isOwner={isOwner} setMergeOnAccept={setMergeOnAccept} />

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

      <HereCheckouts places={places} />

      <YourCribs openCribId={crib.cribId} />
    </div>
  );
};
