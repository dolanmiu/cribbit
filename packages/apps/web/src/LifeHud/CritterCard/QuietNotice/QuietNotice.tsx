import { useId } from "react";

import { Button } from "@punktown/core/ui/components/button";

import "./quietNotice.css";

type QuietNoticeProps = {
  readonly critterName: string;
  /** When its runner last heard from its agent. */
  readonly quietSinceMs: number;
  readonly onStop: () => void;
};

/** A moment as the person's own clock reads it, such as "2:05 PM". */
const timeOf = (ms: number): string =>
  new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

/**
 * Says a critter's agent has gone quiet at work. It may be stuck on
 * something it can't show, or looping, or just on a long build, and only a
 * person can tell which, so it offers a look and a way to stop the work
 * rather than stopping anything itself. It names the time the agent last
 * spoke, which stays true however long the card is open.
 */
export const QuietNotice = ({ critterName, quietSinceMs, onStop }: QuietNoticeProps) => {
  const titleId = useId();

  return (
    <section aria-labelledby={titleId} className="quiet-notice">
      <h3 className="quiet-notice__title" id={titleId}>
        {`${critterName} has gone quiet`}
      </h3>
      <p className="quiet-notice__text">
        {`Its agent hasn't said anything since ${timeOf(quietSinceMs)}. It may be stuck: look in on its checkout, or stop the work.`}
      </p>
      <Button className="quiet-notice__stop" onClick={onStop} variant="outline">
        Stop the work
      </Button>
    </section>
  );
};
