import { type FormEvent, useId, useState } from "react";

import { Button } from "@cribbit/core/ui/components/button";
import { type Board, copyAgainTitle, keepElsewhereTitle } from "@cribbit/crib";

import type { CribSnapshot } from "../../../crib/cribSnapshot";
import type { Asker } from "../pieceHooks";
import { keepingOf, whereProblem } from "./keeping";

import "./boardKeeping.css";

type BoardKeepingProps = {
  readonly board: Board;
  readonly crib: Pick<CribSnapshot, "critters" | "tasks">;
  /** The critters whose agents could copy it. */
  readonly askers: readonly Asker[];
  /** Queues a task for a critter; it rejects when the crib turned the write down. */
  readonly onQueue: (critterId: string, title: string) => Promise<void>;
};

/**
 * Where a kanban board is kept. A board copied from elsewhere, such as a
 * Notion database, links there, says how it's copied, and asks a critter to
 * copy it again. A board kept here offers to keep it somewhere else: the
 * player pastes its address and asks a critter, whose agent copies it here
 * with its own tools, since Cribbit never reaches Notion itself.
 */
export const BoardKeeping = ({ board, crib, askers, onQueue }: BoardKeepingProps) => {
  const addressId = useId();
  const [note, setNote] = useState<string | null>(null);
  const keeping = keepingOf(board, crib);
  const ask = (critterId: string, title: string, onDone: () => void = () => {}) => {
    setNote(null);
    onQueue(critterId, title)
      .then(onDone)
      .catch(() => setNote("That didn't save. Try again."));
  };
  const keepElsewhere = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const form = event.currentTarget;
    const critterId = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") ?? "";
    const where = String(new FormData(form).get("where") ?? "").trim();
    const problem = whereProblem(where);

    if (problem !== null) {
      setNote(problem);
      return;
    }

    ask(critterId, keepElsewhereTitle(board.furnitureId, where), () => form.reset());
  };

  return (
    <div
      className="hud-slip board-keeping"
      data-kept={keeping.where === null ? "here" : "elsewhere"}
    >
      {keeping.where === null ? (
        <p className="board-keeping__label">Kept in the crib</p>
      ) : (
        <p className="board-keeping__label">
          {"Copied from "}
          <a href={keeping.where} rel="noreferrer" target="_blank">
            {new URL(keeping.where).host}
          </a>
        </p>
      )}
      {keeping.wiring !== null && <p className="board-keeping__wiring">{keeping.wiring}</p>}
      {keeping.kept !== null && <p className="board-keeping__wiring">{keeping.kept}</p>}

      {keeping.inHand !== null ? (
        <p className="board-keeping__in-hand">{`${keeping.inHand} is on it.`}</p>
      ) : askers.length === 0 ? null : keeping.where !== null ? (
        <div className="board-keeping__askers">
          {askers.map((asker) => (
            <Button
              aria-label={`Ask ${asker.name} to copy it again`}
              key={asker.id}
              onClick={() => ask(asker.id, copyAgainTitle(board.furnitureId))}
              size="sm"
              variant="outline"
            >
              {`Ask ${asker.name}`}
            </Button>
          ))}
        </div>
      ) : (
        <form className="board-keeping__form" noValidate onSubmit={keepElsewhere}>
          <label className="board-keeping__wiring" htmlFor={addressId}>
            Keep it somewhere else, such as Notion
          </label>
          <input
            className="board-keeping__address"
            id={addressId}
            name="where"
            placeholder="https://www.notion.so/…"
            type="url"
          />
          <div className="board-keeping__askers">
            {askers.map((asker) => (
              <Button
                aria-label={`Ask ${asker.name} to keep it there`}
                key={asker.id}
                size="sm"
                type="submit"
                value={asker.id}
                variant="outline"
              >
                {`Ask ${asker.name}`}
              </Button>
            ))}
          </div>
        </form>
      )}
      <p aria-live="polite" className="board-keeping__note">
        {note}
      </p>
    </div>
  );
};
