import { useState } from "react";

import type { Accounts } from "../account/account";
import { MeadowPage } from "../MeadowBackdrop/MeadowBackdrop";
import { MeadowCard, type MeadowCardAction } from "../MeadowBackdrop/MeadowCard/MeadowCard";
import { handOverToTerminal, readTerminalRequest } from "./terminalRequest";

/** Where connecting has got to, once the page has a request it can answer. */
type Progress = "ready" | "pending" | "failed" | "sent";

type ConnectPageProps = {
  /** Signing in, or `null` on a build with no Firebase configuration. */
  accounts: Accounts | null;
  /** The page address's query, which carries the terminal's request. */
  search: string;
};

type CardText = {
  readonly lede: string;
  readonly note: string;
  readonly action: "connect" | null;
};

const text: Readonly<Record<Progress | "unavailable" | "broken", CardText>> = {
  ready: {
    lede: "Your terminal asked to join your crib as you. Only go on if you just ran cribbit on this computer.",
    note: "",
    action: "connect",
  },
  pending: {
    lede: "Your terminal asked to join your crib as you. Only go on if you just ran cribbit on this computer.",
    note: "Finish with Google in the window that opened.",
    action: "connect",
  },
  failed: {
    lede: "Your terminal asked to join your crib as you. Only go on if you just ran cribbit on this computer.",
    note: "That didn't go through. Try again.",
    action: "connect",
  },
  sent: {
    lede: "You're signed in. Head back to your terminal.",
    note: "",
    action: null,
  },
  broken: {
    lede: "This link didn't come from your terminal. Run cribbit again for a fresh one.",
    note: "",
    action: null,
  },
  unavailable: {
    lede: "Signing in isn't set up on this build yet.",
    note: "",
    action: null,
  },
};

/**
 * Where the terminal app sends someone to sign in. A terminal can't sign in
 * with Google itself, so it opens this page with the port it listens on; the
 * page signs in with Google here and posts the ID token back to it. The
 * person presses the button themselves, so a link from anywhere else can't
 * sign a terminal in behind their back.
 */
export const ConnectPage = ({ accounts, search }: ConnectPageProps) => {
  const [progress, setProgress] = useState<Progress>("ready");
  const request = readTerminalRequest(search);
  const shown = accounts === null ? "unavailable" : request === null ? "broken" : progress;
  const { lede, note, action } = text[shown];

  const connect = async (): Promise<void> => {
    if (accounts === null || request === null) {
      return;
    }

    setProgress("pending");

    try {
      handOverToTerminal(request, await accounts.googleIdToken());
      setProgress("sent");
    } catch {
      setProgress("failed");
    }
  };

  const button: MeadowCardAction | null =
    action === null
      ? null
      : {
          label: "Connect with Google",
          onPress: () => void connect(),
          disabled: shown === "pending",
        };

  return (
    <MeadowPage>
      <MeadowCard
        action={button}
        lede={lede}
        note={note}
        noteTone={shown === "failed" ? "error" : undefined}
        title="Connect your terminal"
      />
    </MeadowPage>
  );
};
