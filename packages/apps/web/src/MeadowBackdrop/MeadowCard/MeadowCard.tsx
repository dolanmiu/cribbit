import { type ReactNode, useId } from "react";

import { Button } from "@cribbit/core/ui/components/button";

import "./meadowCard.css";

/** One button on the card, the only thing it asks of the visitor. */
export type MeadowCardAction = {
  readonly label: string;
  /** Absent, or with `disabled`, while the button can't be pressed. */
  readonly onPress?: () => void;
  readonly disabled?: boolean;
};

type MeadowCardProps = {
  title: string;
  lede: ReactNode;
  /** The card's one button, or none once there is nothing left to press. */
  action: MeadowCardAction | null;
  /** A quieter way out under it, such as turning an invite down for now. */
  aside?: MeadowCardAction;
  /** A line under the button saying how things stand; empty keeps its place. */
  note: string;
  noteTone?: "error";
};

/**
 * A paper card over the still meadow, asking the visitor for one thing. The
 * pages around the meadow (signing in, connecting a terminal, answering an
 * invite) all speak through one, so they read as the same place.
 */
export const MeadowCard = ({ title, lede, action, aside, note, noteTone }: MeadowCardProps) => {
  const titleId = useId();

  return (
    <section aria-labelledby={titleId} className="meadow-card">
      <h1 className="meadow-card__title" id={titleId}>
        {title}
      </h1>
      <p className="meadow-card__lede">{lede}</p>
      {action === null ? null : (
        <Button
          className="meadow-card__button"
          disabled={action.disabled === true || action.onPress === undefined}
          onClick={action.onPress}
          size="lg"
        >
          {action.label}
        </Button>
      )}
      {aside === undefined ? null : (
        <Button
          className="meadow-card__aside"
          disabled={aside.disabled === true || aside.onPress === undefined}
          onClick={aside.onPress}
          variant="ghost"
        >
          {aside.label}
        </Button>
      )}
      <p className="meadow-card__note" data-tone={noteTone} role="status">
        {note}
      </p>
    </section>
  );
};
