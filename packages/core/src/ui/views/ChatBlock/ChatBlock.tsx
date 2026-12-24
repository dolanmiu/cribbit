import { useEffect, useLayoutEffect, useRef, useState } from "react";

import type { BlockData } from "@cribbit/crib/views";

import { clockTime, dayName } from "../words";
import { runsOf } from "./chatRuns";

import "./chatBlock.css";

type Chat = BlockData<"chat">;

/** Asks the service for the page before one, by what the last page said to ask for. */
export type FetchOlder = (older: string) => Promise<Chat>;

/**
 * A conversation, opened at its newest. Scrolling up brings older messages a
 * page at a time, holding what's being read where it is as they arrive.
 */
export const ChatBlock = ({
  data,
  now,
  fetchOlder,
}: {
  data: Chat;
  now: Date;
  fetchOlder?: FetchOlder;
}) => {
  const [pages, setPages] = useState<readonly Chat[]>([]);
  const [hasFailed, setHasFailed] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const tall = useRef(0);
  const older = (pages[0] ?? data).older;
  const messages = [...pages.flatMap((page) => page.messages), ...data.messages];

  useLayoutEffect(() => {
    const box = scroller.current;

    if (box) {
      // Pinned to the end at first, then moved by just what was added above.
      box.scrollTop += box.scrollHeight - tall.current;
      tall.current = box.scrollHeight;
    }
  }, [pages]);

  useEffect(() => {
    if (!older || !fetchOlder || hasFailed || !top.current) {
      return;
    }

    const watcher = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          watcher.disconnect();
          fetchOlder(older).then(
            (page) => setPages((held) => [page, ...held]),
            () => setHasFailed(true),
          );
        }
      },
      { root: scroller.current, rootMargin: "120px 0px 0px 0px" },
    );

    watcher.observe(top.current);

    return () => watcher.disconnect();
  }, [older, fetchOlder, hasFailed]);

  return (
    <div
      aria-label="Messages"
      className="view-chat"
      ref={scroller}
      role="log"
      // Focusable, so the keyboard can scroll it too.
      tabIndex={0}
    >
      <div className="view-chat__top" ref={top}>
        {hasFailed ? (
          <button className="view-button" onClick={() => setHasFailed(false)} type="button">
            Couldn’t get older messages. Try again
          </button>
        ) : older && fetchOlder ? (
          "Getting older messages"
        ) : (
          "The start of what’s kept"
        )}
      </div>
      {runsOf(messages).map((run) => (
        <div key={run.key}>
          {run.opensDay && <p className="view-chat__day">{dayName(run.at, now)}</p>}
          <div className="view-chat__run" data-mine={run.mine || undefined}>
            <p className="view-chat__who">
              <b>{run.mine ? "You" : run.from}</b> <time>{clockTime(run.at)}</time>
            </p>
            {run.messages.map((message) => (
              <p className="view-chat__said" key={message.id}>
                {message.text}
              </p>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};
