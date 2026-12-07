import { Button } from "@cribbit/core/ui/components/button";

import { MeadowNotice, MeadowPage } from "../MeadowBackdrop/MeadowBackdrop";

import "./signInPage.css";

/**
 * Where signing in has got to, as the page shows it. `unavailable` is a build
 * with no Firebase configuration, where nobody can sign in at all.
 */
export type SignInStatus = "checking" | "ready" | "pending" | "failed" | "unavailable";

type SignInPageProps = {
  status: SignInStatus;
  /** Starts signing in; absent where nobody can sign in. */
  onSignIn?: () => void;
};

const notes: Readonly<Record<SignInStatus, string>> = {
  checking: "Opening the meadow…",
  ready: "",
  pending: "Finish signing in with Google in the window that opened.",
  failed: "That didn't go through. Try again.",
  unavailable: "Signing in isn't set up on this build yet.",
};

/**
 * The first thing anyone sees: the meadow, quiet behind a paper card that asks
 * them to sign in. Nobody plays signed out, because a crib lives in Firestore
 * and is shared with the people its owner invites.
 *
 * While Auth is still finding out whether a session was restored, only the
 * meadow shows, so a returning visitor goes straight in without the card
 * flashing up first.
 */
export function SignInPage({ status, onSignIn }: SignInPageProps) {
  const note = notes[status];

  if (status === "checking") {
    return <MeadowNotice>{note}</MeadowNotice>;
  }

  return (
    <MeadowPage>
      <section aria-labelledby="sign-in-title" className="sign-in__card">
        <h1 className="sign-in__title" id="sign-in-title">
          Cribbit
        </h1>
        <p className="sign-in__lede">
          Your agents, at home. Sign in to open your crib, and to build it with the friends you
          invite.
        </p>
        <Button
          className="sign-in__button"
          disabled={status === "pending" || status === "unavailable"}
          onClick={onSignIn}
          size="lg"
        >
          Continue with Google
        </Button>
        <p
          className="sign-in__note"
          data-tone={status === "failed" ? "error" : undefined}
          role="status"
        >
          {note}
        </p>
      </section>
    </MeadowPage>
  );
}
