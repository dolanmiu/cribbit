/** Passes values on, but never more often than it was told to. */
export type Paced<Value> = {
  /** Offers the latest value: sent now if it's been long enough, or once it has. */
  readonly offer: (value: Value) => void;
  /**
   * Forgets what was last sent, and drops anything waiting, as when what it
   * stood for was cleared some other way; the next offer goes out as new.
   */
  readonly reset: () => void;
};

/**
 * Sends the latest of the values offered, at most once every `everyMs`, and
 * never the same value twice running, by `same`. A value offered too soon
 * waits until the time is up, and is replaced by any offered after it, so a
 * flurry of changes costs one send at the end of it rather than one each.
 */
export const paced = <Value>(
  everyMs: number,
  send: (value: Value) => void,
  same: (one: Value, other: Value) => boolean = Object.is,
): Paced<Value> => {
  let sent: { readonly value: Value } | null = null;
  let sentAtMs = -Infinity;
  let waiting: { readonly value: Value } | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const sendNow = (value: Value): void => {
    sent = { value };
    sentAtMs = Date.now();
    send(value);
  };

  const flush = (): void => {
    timer = null;

    if (waiting !== null && (sent === null || !same(waiting.value, sent.value))) {
      sendNow(waiting.value);
    }

    waiting = null;
  };

  return {
    offer: (value) => {
      if (timer !== null) {
        waiting = { value };
        return;
      }

      if (sent !== null && same(sent.value, value)) {
        return;
      }

      const wait = sentAtMs + everyMs - Date.now();

      if (wait <= 0) {
        sendNow(value);
        return;
      }

      waiting = { value };
      timer = setTimeout(flush, wait);
    },
    reset: () => {
      if (timer !== null) {
        clearTimeout(timer);
      }

      timer = null;
      waiting = null;
      sent = null;
    },
  };
};
