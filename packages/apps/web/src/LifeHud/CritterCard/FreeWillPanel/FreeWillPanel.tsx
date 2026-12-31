import { useId, useState } from "react";

import { ToggleGroup, ToggleGroupItem } from "@punktown/core/ui/components/toggle-group";
import { callsLeft, callsToday, freeWillOf, type StoredFreeWill } from "@punktown/crib";
import { freeWillChoices } from "@punktown/models";

import { useSignedIn } from "../../../account/AccountContext";
import type { InhabitedCrib } from "../../../crib/cribSnapshot";
import type { Critter } from "../../../critters/critter";
import { whyNotDirect } from "../whyNotDirect";

import "./freeWillPanel.css";

type FreeWillPanelProps = {
  readonly critter: Critter;
  readonly crib: InhabitedCrib;
  /** Sets how many calls a day it may make for itself; it rejects when the crib turned that down. */
  readonly onLimit: (dailyLimit: number) => Promise<void>;
};

/** How many of its latest choices the card has room for. */
const mostShown = 3;

const clock = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });

/** What a critter does when it has no work, as its limit has it. */
const summaryOf = (name: string, freeWill: Pick<StoredFreeWill, "dailyLimit">, left: number) => {
  if (freeWill.dailyLimit === 0) {
    return `Off, so with no work to do ${name} only sees to its needs.`;
  }

  return left === 0
    ? `${name} has used today's calls, so it only sees to its needs until midnight.`
    : `With no work to do, ${name} decides for itself what to do next.`;
};

/**
 * What a critter does with its own time: how many calls a day its agent may
 * make of its own accord, and what it chose lately and why. Each choice, and
 * each line it says in a chat, is a call of a real agent, so the person whose
 * computer runs it says how many it gets, or turns it off. Everyone in the
 * crib can read it. A sample critter has no agent, so has nothing here.
 */
export const FreeWillPanel = ({ critter, crib, onLimit }: FreeWillPanelProps) => {
  const headingId = useId();
  const limitId = useId();
  const { account } = useSignedIn();
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const { id, name } = critter;

  if ((crib.critters.find((each) => each.id === id)?.home ?? null) === null) {
    return null;
  }

  const nowMs = Date.now();
  const written = crib.freeWills.find(({ critterId }) => critterId === id) ?? null;
  const freeWill = freeWillOf(crib, crib.freeWills, id, nowMs);
  const { dailyLimit, lately } = freeWill;
  const readOnly = whyNotDirect(critter, crib, written, account.uid, "set its free will") !== null;

  const choose = ([chosen]: readonly string[]): void => {
    // Pressing the limit it has would leave none chosen.
    if (chosen === undefined || Number(chosen) === dailyLimit) {
      return;
    }

    setSaving(true);
    setFailed(false);
    onLimit(Number(chosen))
      .catch(() => setFailed(true))
      .finally(() => setSaving(false));
  };

  return (
    <section aria-labelledby={headingId} className="free-will">
      <h3 className="free-will__title" id={headingId}>
        Free will
      </h3>
      <p className="critter-card__lede">{summaryOf(name, freeWill, callsLeft(freeWill, nowMs))}</p>

      <div className="free-will__limit">
        <span className="free-will__label" id={limitId}>
          AI calls a day
        </span>
        <ToggleGroup
          aria-labelledby={limitId}
          className="free-will__limits"
          disabled={readOnly || saving}
          onValueChange={choose}
          value={[String(dailyLimit)]}
          variant="outline"
        >
          {freeWillChoices.map((calls) => (
            <ToggleGroupItem className="free-will__choice" key={calls} value={String(calls)}>
              {calls === 0 ? "Off" : calls}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      <p aria-live="polite" className="free-will__note" data-failed={failed}>
        {failed
          ? "That didn't save. Try again."
          : `${callsToday(freeWill, nowMs)} used today. Each choice, and each line of a chat, is one.`}
      </p>

      {lately.length > 0 && (
        <ul aria-label={`What ${name} chose lately`} className="free-will__lately">
          {lately.slice(0, mostShown).map(({ did, thought, atMs }) => (
            <li className="whim" key={atMs}>
              <span className="whim__did">
                <time className="whim__when" dateTime={new Date(atMs).toISOString()}>
                  {clock.format(atMs)}
                </time>{" "}
                {did}
              </span>
              {thought !== "" && <span className="whim__thought">{`“${thought}”`}</span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
