import { useId, useState } from "react";

import { Button } from "@punktown/core/ui/components/button";
import { ToggleGroup, ToggleGroupItem } from "@punktown/core/ui/components/toggle-group";
import { crewOf } from "@punktown/crib";
import { knownAgents, type WorkState } from "@punktown/crib/agents";

import { type AddedCheckout, useCheckouts } from "../../../../checkouts/CheckoutsContext";
import type { RunningPlace } from "../../../../crib/runner/whereCrittersRun";
import { AgentsAtOnce } from "./AgentsAtOnce/AgentsAtOnce";
import { BeyondTasksSetting } from "./BeyondTasksSetting/BeyondTasksSetting";
import { CrewSize } from "./CrewSize/CrewSize";
import { KeysHere } from "./KeysHere/KeysHere";
import { SpendingHere } from "./SpendingHere/SpendingHere";

import "./hereCheckouts.css";

/** The latest from a checkout's agent, as one line, or nothing yet. */
const workLine = (work: WorkState | undefined): string | null => {
  if (work === undefined) {
    return null;
  }

  if (work.question !== null) {
    return `Asking in the meadow: ${work.question.action}`;
  }

  if (work.task !== null) {
    return `Working on: ${work.task.title}`;
  }

  return work.activity.at(-1) ?? null;
};

/** What the page says after the person picks a folder, by what came of it. */
const addedNotes: Readonly<Record<AddedCheckout, string | null>> = {
  added: null,
  cancelled: null,
  already: "That checkout already runs here.",
};

type HereCheckoutsProps = {
  /** Where each of the crib's critters runs now, as the Crib page lists them. */
  readonly places: readonly RunningPlace[];
};

/**
 * The checkouts on this computer that the desktop app runs critters for, as
 * a terminal in each would: adding one moves its critter in, and its tasks
 * run with the chosen agent, which asks in the meadow before it acts. Only
 * the desktop app can run a checkout, so a browser tab shows nothing here.
 */
export const HereCheckouts = ({ places }: HereCheckoutsProps) => {
  const checkouts = useCheckouts();
  const headingId = useId();
  const agentId = useId();
  const [note, setNote] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  if (checkouts === null) {
    return null;
  }

  const { list, work, problem, agent, chooseAgent, add, remove, setCrew } = checkouts;
  const hasTask = (critterId: string): boolean => work[critterId]?.task != null;
  // A task under way keeps its agent, so the choice waits for them all to finish.
  const busy = list.some((checkout) =>
    crewOf(checkout, checkout.crew).some(({ id }) => hasTask(id)),
  );

  const addCheckout = (): void => {
    setAdding(true);
    setNote(null);
    add()
      .then((added) => setNote(addedNotes[added]))
      .catch(() => setNote("That folder couldn't be opened. Try another."))
      .finally(() => setAdding(false));
  };

  return (
    <section aria-labelledby={headingId} className="here-checkouts">
      <h4 className="crib-panel__heading" id={headingId}>
        Checkouts on this computer
      </h4>
      <p className="options-panel__note">
        A critter lives in each, and this app runs it as a terminal there would. Its agent asks you
        in the meadow before it acts. A crew past the first critter works in git worktrees of the
        checkout.
      </p>

      <div className="here-checkouts__agent">
        <span className="here-checkouts__label" id={agentId}>
          Agent
        </span>
        <ToggleGroup
          aria-labelledby={agentId}
          disabled={busy}
          onValueChange={(value: string[]) => value[0] !== undefined && chooseAgent(value[0])}
          spacing={0}
          value={[agent.id]}
          variant="outline"
        >
          {knownAgents.map(({ id, label }) => (
            <ToggleGroupItem key={id} value={id}>
              {label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <p className="options-panel__note">
          {busy
            ? "It can change once the tasks under way are done."
            : "It starts with npx, so it needs Node, and an API key: added below, set in your shell, or a sign-in of its own."}
        </p>
      </div>

      {checkouts.atOnce !== undefined && (
        <AgentsAtOnce atOnce={checkouts.atOnce} onLimit={checkouts.limitAgents} />
      )}

      <BeyondTasksSetting beyond={checkouts.beyondTasks} onChange={checkouts.setBeyondTasks} />

      <KeysHere keys={checkouts.keys} spending={checkouts.spending} />

      <SpendingHere spending={checkouts.spending} />

      {list.length > 0 && (
        <ul className="crib-panel__places">
          {list.map((checkout) => {
            const { home, name, path } = checkout;
            const running = places.find(({ id }) => id === home);
            const shownName = running?.name ?? name;
            const crew = crewOf(checkout, checkout.crew);
            // A crewmate's line says whose it is; a checkout on its own needs no name.
            const lines = crew.flatMap(({ id, name: crewName }) => {
              const line = workLine(work[id]);
              const who = places.find((place) => place.id === id)?.name ?? crewName;

              return line === null
                ? []
                : [{ id, line: crew.length > 1 ? `${who}: ${line}` : line }];
            });

            return (
              <li className="here-checkouts__checkout" key={home}>
                <span className="here-checkouts__who">
                  <span className="crib-panel__critter">{shownName}</span>{" "}
                  <span className="crib-panel__where">{running?.place ?? "Moving in"}</span>
                </span>
                <span className="here-checkouts__path">{path}</span>
                <CrewSize
                  busy={crew.some(({ id }) => hasTask(id))}
                  crew={checkout.crew}
                  name={shownName}
                  onCrew={(size) => setCrew(path, size)}
                />
                {lines.map(({ id, line }) => (
                  <span className="here-checkouts__work" key={id}>
                    {line}
                  </span>
                ))}
                <Button
                  aria-label={`Stop running ${shownName} here`}
                  className="here-checkouts__stop"
                  onClick={() => remove(path)}
                  size="sm"
                  variant="outline"
                >
                  Stop
                </Button>
              </li>
            );
          })}
        </ul>
      )}

      {problem === null ? (
        <Button
          className="options-panel__submit"
          disabled={adding}
          onClick={addCheckout}
          variant="outline"
        >
          Add a checkout…
        </Button>
      ) : (
        <p className="options-panel__note" role="alert">
          {problem}
        </p>
      )}
      {note !== null && (
        <p className="options-panel__note" role="status">
          {note}
        </p>
      )}
    </section>
  );
};
