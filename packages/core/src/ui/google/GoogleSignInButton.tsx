import { GoogleG } from "./GoogleG/GoogleG";

import "@fontsource/google-sans/latin-500.css";
import "./googleSignInButton.css";

type GoogleSignInButtonProps = {
  /** Starts signing in with Google; absent while there's nothing to start. */
  readonly onClick?: () => void;
  readonly disabled?: boolean;
  /** Places the button in its surroundings; its own look is Google's, not ours. */
  readonly className?: string;
};

/**
 * Google's "Continue with Google" button, kept to Google's sign-in branding
 * guidelines: its G, its type, its colours and only the words they allow.
 * People decide whether to trust a sign-in by whether it looks like Google's,
 * so every button that opens Google's sign-in uses this one rather than ours.
 */
export const GoogleSignInButton = ({
  onClick,
  disabled = false,
  className,
}: GoogleSignInButtonProps) => {
  return (
    <button
      className={className === undefined ? "google-sign-in" : `google-sign-in ${className}`}
      disabled={disabled || onClick === undefined}
      onClick={onClick}
      type="button"
    >
      <span aria-hidden="true" className="google-sign-in__state" />
      <GoogleG className="google-sign-in__logo" />
      <span className="google-sign-in__label">Continue with Google</span>
    </button>
  );
};
