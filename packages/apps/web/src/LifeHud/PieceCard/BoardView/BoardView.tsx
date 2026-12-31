import type { CSSProperties } from "react";

import { type Board, cardsIn, type StoredCritter } from "@punktown/crib";

import "./boardView.css";

type BoardViewProps = {
  readonly board: Board;
  /** The crib's critters, to say whose agent is on a card. */
  readonly critters: readonly StoredCritter[];
};

/**
 * A kanban board written out in full, since the meadow shows it too small to
 * read: each swim lane in turn, its columns side by side, and on every card
 * whose agent is on it. Agents keep the board,
 * so it's here to read, not to change.
 */
export const BoardView = ({ board, critters }: BoardViewProps) => {
  const lanes: readonly (string | null)[] = board.lanes.length === 0 ? [null] : board.lanes;
  const nameOf = (critterId: string): string =>
    critters.find(({ id }) => id === critterId)?.name ?? "A critter that's left";

  if (board.cards.length === 0) {
    return (
      <div className="board-view">
        <p className="board-view__empty">{`No cards yet, in ${board.columns.join(", ")}.`}</p>
      </div>
    );
  }

  return (
    <div className="board-view">
      {lanes.map((lane) => (
        <section aria-label={lane ?? "The board"} className="board-view__lane" key={lane ?? ""}>
          {lane !== null && <h3 className="board-view__lane-name">{lane}</h3>}
          <div
            className="board-view__columns"
            style={{ "--board-columns": board.columns.length } as CSSProperties}
          >
            {board.columns.map((column) => (
              <div className="board-view__column" key={column}>
                <h4 className="board-view__column-name">
                  {column}
                  <span className="board-view__count">{cardsIn(board, column, lane).length}</span>
                </h4>
                <ul
                  aria-label={lane === null ? column : `${lane}, ${column}`}
                  className="board-view__cards"
                >
                  {cardsIn(board, column, lane).map((card) => (
                    <li className="board-view__card" key={card.id}>
                      <p className="board-view__title">{card.title}</p>
                      {card.note !== "" && <p className="board-view__note">{card.note}</p>}
                      {card.critterId !== null && (
                        <p className="board-view__taken">{`${nameOf(card.critterId)} is on it`}</p>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
};
