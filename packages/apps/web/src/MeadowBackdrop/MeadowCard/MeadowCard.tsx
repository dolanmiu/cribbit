import { type ReactNode, useId } from "react";

import { Button } from "@punktown/core/ui/components/button";
import { GoogleSignInButton } from "@punktown/core/ui/google/GoogleSignInButton";

import "./meadowCard.css";

/** What pressing one of the card's buttons does, and whether it can be pressed yet. */
type Press = {
  /** Absent, or with `disabled`, while the button can't be pressed. */
  readonly onPress?: () => void;
  readonly disabled?: boolean;
};

/** One button on the card, the only thing it asks of the visitor. */
export type MeadowCardAction = Press & { readonly label: string };

/**
 * The card's button when pressing it opens Google's sign-in. It's Google's own
 * button then, whose words Google sets, so it takes no label.
 */
export type MeadowCardGoogleAction = Press & { readonly google: true };

type MeadowCardProps = {
  title: string;
  lede: ReactNode;
  /** The card's one button, or none once there is nothing left to press. */
  action: MeadowCardAction | MeadowCardGoogleAction | null;
  /** A quieter way out under it, such as turning an invite down for now. */
  aside?: MeadowCardAction;
  /** A line under the button saying how things stand; empty keeps its place. */
  note: string;
  noteTone?: "error";
  /** A page to read before pressing anything, such as what PunkTown keeps about them. */
  smallPrint?: { readonly label: string; readonly href: string };
};

const CardButton = ({ action }: { action: MeadowCardAction | MeadowCardGoogleAction }) => {
  const disabled = action.disabled === true || action.onPress === undefined;

  return "google" in action ? (
    <GoogleSignInButton
      className="meadow-card__google"
      disabled={disabled}
      onClick={action.onPress}
    />
  ) : (
    <Button className="meadow-card__button" disabled={disabled} onClick={action.onPress} size="lg">
      {action.label}
    </Button>
  );
};

/**
 * A card over the still meadow, asking the visitor for one thing. The
 * pages around the meadow (signing in, connecting a terminal, answering an
 * invite) all speak through one, so they read as the same place.
 */
export const MeadowCard = ({
  title,
  lede,
  action,
  aside,
  note,
  noteTone,
  smallPrint,
}: MeadowCardProps) => {
  const titleId = useId();

  return (
    <section aria-labelledby={titleId} className="meadow-card">
      <h1 className="meadow-card__title" id={titleId}>
        {title}
      </h1>
      <p className="meadow-card__lede">{lede}</p>
      {action === null ? null : <CardButton action={action} />}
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
      {smallPrint === undefined ? null : (
        <a
          className="meadow-card__small-print"
          href={smallPrint.href}
          rel="noopener noreferrer"
          target="_blank"
        >
          {smallPrint.label}
        </a>
      )}
    </section>
  );
};
