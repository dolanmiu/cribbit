import { useEffect, useRef } from "react";

import { type AskingCrib, waitingOn } from "@punktown/crib";

import { notifiesWhenAway } from "./notifyWhenAway";

/** Whether the meadow is out of sight: in a tab behind others, or a window behind another app. */
const isAway = (): boolean => document.visibilityState === "hidden" || !document.hasFocus();

/**
 * Takes a notification away. The desktop app's window shows notifications
 * through Tauri, whose notifications can't be closed, so there it stays.
 */
const takeAway = (notification: Notification): void => {
  (notification.close as (() => void) | undefined)?.call(notification);
};

/**
 * Tells of each thing a critter of the open crib starts waiting on with a
 * notification, while the meadow is out of sight, for someone who turned it
 * on in Options: in sight, the meadow says it itself. Clicking one brings the
 * meadow forward, and it goes once the wait is over, wherever it was
 * answered. What already waits when the crib opens isn't told, as the
 * extension doesn't, and the meadow opens a crib afresh each time, so a
 * crib chosen in its place starts afresh too.
 */
export const useWaitingNotifications = (crib: AskingCrib): void => {
  const told = useRef<Map<string, Notification | null> | null>(null);

  useEffect(() => {
    const waiting = waitingOn(crib, Date.now());
    const before = told.current;
    const now = new Map(
      waiting.map((wait): [string, Notification | null] => {
        const shown = before?.get(wait.key);

        if (before === null || shown !== undefined || !isAway() || !notifiesWhenAway()) {
          return [wait.key, shown ?? null];
        }

        const notification = new Notification(wait.title, { body: wait.body, tag: wait.key });

        notification.onclick = () => {
          window.focus();
          takeAway(notification);
        };
        return [wait.key, notification];
      }),
    );

    before?.forEach((notification, key) => {
      if (notification !== null && !now.has(key)) {
        takeAway(notification);
      }
    });
    told.current = now;
  }, [crib]);
};
