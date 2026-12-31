import type { SignInWindow } from "../account/account";
import { MeadowNotice, MeadowPage } from "../MeadowBackdrop/MeadowBackdrop";
import { MeadowCard } from "../MeadowBackdrop/MeadowCard/MeadowCard";
import { webAddress } from "../services/webAddress";

/**
 * Where signing in has got to, as the page shows it. `unavailable` is a build
 * with no Firebase configuration, where nobody can sign in at all.
 */
export type SignInStatus = "checking" | "ready" | "pending" | "failed" | "unavailable";

type SignInPageProps = {
  status: SignInStatus;
  /** Starts signing in; absent where nobody can sign in. */
  onSignIn?: () => void;
  /** Whether they came by an invite link, which only says whose crib once they've signed in. */
  invited?: boolean;
  /** Where Google's sign-in shows, so the page can say where to finish. */
  through?: SignInWindow;
};

const notes: Readonly<Record<SignInStatus, string>> = {
  checking: "Opening the meadow…",
  ready: "",
  pending: "Finish signing in with Google in the window that opened.",
  failed: "That didn't go through. Try again.",
  unavailable: "Signing in isn't set up on this build yet.",
};

/** What changes when Google's sign-in shows in the person's browser instead. */
const inBrowser: Readonly<Partial<Record<SignInStatus, string>>> = {
  pending: "Finish signing in with Google in your browser.",
};

/**
 * The first thing anyone sees: the meadow, quiet behind a plain card that asks
 * them to sign in. Nobody plays signed out, because a crib lives in Firestore
 * and is shared with the people its owner invites.
 *
 * An invite link can't say whose crib it is until they've signed in, since
 * only someone signed in may read it, so the card just says they're invited.
 *
 * While Auth is still finding out whether a session was restored, only the
 * meadow shows, so a returning visitor goes straight in without the card
 * flashing up first.
 */
export const SignInPage = ({
  status,
  onSignIn,
  invited = false,
  through = "popup",
}: SignInPageProps) => {
  const note = (through === "browser" ? inBrowser[status] : undefined) ?? notes[status];
  // A browser tab can be closed and forgotten, unlike a popup, so the button
  // stays to bring it back while the app waits.
  const reopens = through === "browser" && status === "pending";

  if (status === "checking") {
    return <MeadowNotice>{note}</MeadowNotice>;
  }

  return (
    <MeadowPage>
      <MeadowCard
        action={
          reopens
            ? { label: "Open your browser again", onPress: onSignIn }
            : {
                google: true,
                onPress: onSignIn,
                disabled: status === "pending" || status === "unavailable",
              }
        }
        lede={
          invited
            ? "Someone has asked you into their town. Sign in to see whose, and to join them."
            : "Your agents, at home. Sign in to open your town, and to build it with the friends you invite."
        }
        note={note}
        noteTone={status === "failed" ? "error" : undefined}
        smallPrint={{ label: "Privacy", href: `${webAddress()}/privacy` }}
        title="PunkTown"
      />
    </MeadowPage>
  );
};
