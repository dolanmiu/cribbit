import { CalendarClock } from "lucide-react";

import type { BlockData } from "@punktown/crib/views";

import { Tag } from "../Tag/Tag";
import { addDays, dateOf, dayOf, shortDate } from "../words";

import "./boardBlock.css";

type Card = BlockData<"board">["columns"][number]["cards"][number];

const urgencyOf = (due: Date, now: Date): "late" | "soon" | undefined => {
  if (dayOf(due) < dayOf(now)) {
    return "late";
  }

  return dayOf(due) <= dayOf(addDays(now, 1)) ? "soon" : undefined;
};

const dueWords = (due: Date, now: Date): string => {
  return urgencyOf(due, now) === "late" ? `Was due ${shortDate(due)}` : `Due ${shortDate(due)}`;
};

const BoardCard = ({ card, now }: { card: Card; now: Date }) => {
  const due = card.due ? dateOf(card.due) : undefined;

  return (
    <li className="view-board__card">
      <p>{card.title}</p>
      {card.detail && <p className="view-board__detail">{card.detail}</p>}
      {(card.labels.length > 0 || due || card.people.length > 0) && (
        <div className="view-board__foot">
          {card.labels.map((label) => (
            <Tag key={label.text} tone={label.tone}>
              {label.text}
            </Tag>
          ))}
          {due && (
            <span className="view-board__due" data-urgency={urgencyOf(due, now)}>
              <CalendarClock aria-hidden size={13} />
              {dueWords(due, now)}
            </span>
          )}
          {card.people.length > 0 && (
            <span className="view-board__people">{card.people.join(", ")}</span>
          )}
        </div>
      )}
    </li>
  );
};

/** Work in columns, as Trello, Linear, Jira and GitHub all keep it. */
export const BoardBlock = ({ data, now }: { data: BlockData<"board">; now: Date }) => {
  return (
    <div className="view-board">
      {data.columns.map((column) => (
        <section aria-label={column.title} key={column.title}>
          <h4>
            {column.title} <span>{column.cards.length}</span>
          </h4>
          <ul>
            {column.cards.map((card) => (
              <BoardCard card={card} key={card.title} now={now} />
            ))}
          </ul>
          {column.cards.length === 0 && <p className="view-nothing">Nothing here</p>}
        </section>
      ))}
    </div>
  );
};
