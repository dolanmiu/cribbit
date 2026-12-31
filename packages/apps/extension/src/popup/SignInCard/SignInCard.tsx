import { useId, useState } from "react";

import { CritterPortrait } from "@punktown/core/ui/critters/CritterPortrait";
import { GoogleSignInButton } from "@punktown/core/ui/google/GoogleSignInButton";

import "./signInCard.css";

type SignInCardProps = {
  /** Opens the web app's connect page, which signs the extension in. */
  readonly onSignIn: () => Promise<void>;
};

/**
 * Asks someone signed out to sign in. Google won't sign anyone in inside an
 * extension's popup, so the button opens the web app's connect page in a tab,
 * as the terminal and the desktop app do, and the popup shows the crib the
 * next time it opens.
 */
export const SignInCard = ({ onSignIn }: SignInCardProps) => {
  const [note, setNote] = useState<"opened" | "failed" | null>(null);
  const titleId = useId();

  const signIn = (): void => {
    onSignIn().then(
      () => setNote("opened"),
      () => setNote("failed"),
    );
  };

  return (
    <section aria-labelledby={titleId} className="sign-in-card">
      <span className="sign-in-card__portrait">
        <CritterPortrait species="frog" />
      </span>
      <h1 className="sign-in-card__title" id={titleId}>
        Your crib, from the toolbar
      </h1>
      <p className="sign-in-card__lead">
        Sign in to see what your critters are doing, answer what they ask and give them work.
      </p>
      <GoogleSignInButton onClick={signIn} />
      <p className="sign-in-card__note" data-tone={note} role="status">
        {note === "opened" &&
          "Finish signing in on the page that opened, then open PunkTown again."}
        {note === "failed" && "The sign-in page didn't open. Try again."}
      </p>
    </section>
  );
};
