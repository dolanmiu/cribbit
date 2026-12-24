import { RefreshCw, TriangleAlert, Wrench, X } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";

import { clockTime } from "../words";

import "./viewFrame.css";

/**
 * How a view stands. `broken` still shows the last good reading beneath, since
 * yesterday's calendar beats none.
 */
export type ViewState =
  | { readonly is: "ready" }
  | { readonly is: "reading" }
  | { readonly is: "building"; readonly words: string }
  | { readonly is: "broken"; readonly reason: string; readonly since: Date };

export type ViewFrameProps = {
  title: string;
  /** The service it's read from, by name. */
  from: string;
  readAt: Date;
  everyMinutes: number;
  now: Date;
  state: ViewState;
  /** Who builds and mends the view, by name. */
  builder: string;
  onRefresh: () => void;
  onRebuild: () => void;
  onFix: () => void;
  onClose?: () => void;
  /** Extra controls beside the freshness line, such as a way to see the recipe. */
  extra?: ReactNode;
  children: ReactNode;
};

const ago = (from: Date, now: Date): string => {
  const minutes = Math.floor((now.getTime() - from.getTime()) / 60_000);

  if (minutes < 1) {
    return "just now";
  }

  return minutes < 60 ? `${minutes} min ago` : `at ${clockTime(from)}`;
};

const freshness = ({ readAt, everyMinutes, now, state }: ViewFrameProps): string => {
  if (state.is === "building") {
    return state.words;
  }

  if (state.is === "reading") {
    return "Reading now";
  }

  if (state.is === "broken") {
    return `Last read well at ${clockTime(readAt)}`;
  }

  const next = new Date(readAt.getTime() + everyMinutes * 60_000);

  return `Read ${ago(readAt, now)}, next at ${clockTime(next)}`;
};

/**
 * What every view sits in: whose data it is, how fresh, and the three things
 * anyone can ask of it. The line under the title fills towards the next
 * reading, so a stale view never passes for a live one.
 */
export const ViewFrame = (props: ViewFrameProps) => {
  const { title, from, readAt, everyMinutes, now, state, builder, extra, children } = props;
  const isBusy = state.is === "reading" || state.is === "building";
  const gone = Math.min(1, (now.getTime() - readAt.getTime()) / (everyMinutes * 60_000));

  return (
    <section aria-busy={isBusy} aria-label={title} className="view-frame">
      <header>
        <div>
          <h2>{title}</h2>
          <p>From {from}</p>
        </div>
        <button
          className="view-frame__act"
          disabled={isBusy}
          onClick={props.onRefresh}
          type="button"
        >
          <RefreshCw aria-hidden size={15} />
          <span>Refresh</span>
        </button>
        <button
          className="view-frame__act"
          disabled={isBusy}
          onClick={props.onRebuild}
          type="button"
        >
          <Wrench aria-hidden size={15} />
          <span>Build again</span>
        </button>
        {props.onClose && (
          <button
            aria-label="Close"
            className="view-frame__act"
            onClick={props.onClose}
            type="button"
          >
            <X aria-hidden size={18} />
          </button>
        )}
      </header>
      <div
        className="view-frame__fresh"
        data-state={state.is}
        style={{ "--gone": gone } as CSSProperties}
      >
        <p aria-live="polite">{freshness(props)}</p>
        {extra}
      </div>
      {state.is === "broken" && (
        <div className="view-frame__broken" role="alert">
          <TriangleAlert aria-hidden size={18} />
          <div>
            <p>
              <b>{from} changed how it answers.</b> You’re seeing the last good reading.
            </p>
            <p className="view-frame__reason">{state.reason}</p>
          </div>
          <button className="view-button" data-main onClick={props.onFix} type="button">
            Ask {builder} to fix it
          </button>
        </div>
      )}
      <div className="view-frame__body" data-state={state.is}>
        {children}
      </div>
    </section>
  );
};
