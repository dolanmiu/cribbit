import { useEffect, useRef } from "react";

import type { StoredChat, StoredConsult, StoredCritter, StoredFreeWill } from "@cribbit/crib";

import { type Speech, speechOf } from "../chats/speech";
import { tableTalk } from "../chats/tableTalk";
import { consultSpeech } from "../consults/consultSpeech";
import { thoughtsAt } from "../freeWill/thoughts";
import { useWallClock } from "../useWallClock";

import "./chatBubbles.css";

/** How often the bubbles are looked at again, so a finished chat's goodbye comes down. */
const lookAgainMs = 1000;

type ChatBubblesProps = {
  readonly chats: readonly StoredChat[];
  /** What critters are asking each other at their desks. */
  readonly consults?: readonly StoredConsult[];
  readonly critters: readonly (Pick<StoredCritter, "id" | "name" | "meal"> &
    Partial<Pick<StoredCritter, "status" | "errand">>)[];
  /** What each critter chose to do with its own time, which it thinks of as it sets off. */
  readonly freeWills?: readonly StoredFreeWill[];
  /** Who's sat at each dining table, by the table's id, who talk over their meal. */
  readonly tables?: ReadonlyMap<string, readonly string[]>;
  /** Each bubble showing, by the critter it's over, for the meadow to keep over its head. */
  readonly bubbles: Map<string, HTMLElement>;
};

type BubbleProps = {
  readonly critterId: string;
  readonly name: string;
  /** Its line, or `null` while its agent thinks of one. */
  readonly words: string | null;
  readonly isThought: boolean;
  readonly bubbles: Map<string, HTMLElement>;
};

/** One critter's bubble, which tells the meadow it's up so it can be kept over its head. */
const Bubble = ({ critterId, name, words, isThought, bubbles }: BubbleProps) => {
  const ref = useRef<HTMLLIElement>(null);

  useEffect(() => {
    const bubble = ref.current;

    if (bubble === null) {
      return undefined;
    }

    bubbles.set(critterId, bubble);

    return () => {
      bubbles.delete(critterId);
    };
  }, [bubbles, critterId]);

  return (
    <li className="chat-bubble" ref={ref}>
      {words === null ? (
        <p className="chat-bubble__words chat-bubble__words--thinking" key="thinking">
          <span className="chat-bubble__who">{name} is thinking what to say</span>
          <span aria-hidden="true" className="chat-bubble__dots">
            …
          </span>
        </p>
      ) : (
        // Keyed by the line, so each new one pops up afresh.
        <p
          className={
            isThought ? "chat-bubble__words chat-bubble__words--thought" : "chat-bubble__words"
          }
          key={words}
        >
          <span className="chat-bubble__who">{isThought ? `${name} thinks: ` : `${name}: `}</span>
          {words}
        </p>
      )}
    </li>
  );
};

/**
 * What critters' agents are saying to each other in their chats on the
 * bench, as paper speech bubbles over their heads: each line over whoever
 * said it, and a thought over whoever's agent is thinking of the next. They
 * sit on the page over the meadow, which keeps each over its critter
 * (`SpeechAnchors`), and never take a click from it. Critters sat at a table
 * together talk over their meal, a line at a time (`tableTalk`). One that has
 * walked over to ask another something says what, and the other answers
 * (`consultSpeech`). One that has just chosen what to do with its own time
 * thinks of why as it sets off (`thoughtsAt`). One whose agent's tool didn't
 * work says why, until it uses its next.
 */
export const ChatBubbles = ({
  chats,
  consults = [],
  critters,
  freeWills = [],
  tables = new Map(),
  bubbles,
}: ChatBubblesProps) => {
  const nowMs = useWallClock(lookAgainMs);
  const names = new Map(critters.map(({ id, name }) => [id, name]));
  const meals = new Map(critters.map(({ id, meal }) => [id, meal]));
  // What went wrong with a tool comes before any talk: it's said to you.
  const troubles = critters.flatMap(({ id, status, errand = null }) =>
    status === "working" && errand !== null && errand.problem !== null
      ? [{ critterId: id, words: errand.problem }]
      : [],
  );
  // Then work: what critters ask each other comes before a chat, a thought, or talk at the table.
  const said: readonly Speech[] = [
    ...troubles,
    ...consultSpeech(consults, nowMs),
    ...speechOf(chats, nowMs),
    ...thoughtsAt(freeWills, nowMs),
    ...tableTalk(tables, meals, nowMs),
  ];
  // Each critter has one bubble, for the first of what it has to say.
  const speech = said.flatMap(({ critterId, words, isThought = false }, index) => {
    const name = names.get(critterId);
    const isFirst = said.findIndex((each) => each.critterId === critterId) === index;

    return name === undefined || !isFirst ? [] : [{ critterId, name, words, isThought }];
  });

  if (speech.length === 0) {
    return null;
  }

  return (
    <ul aria-label="What the critters are saying" className="chat-bubbles">
      {speech.map((each) => (
        <Bubble bubbles={bubbles} key={each.critterId} {...each} />
      ))}
    </ul>
  );
};
