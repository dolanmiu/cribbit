import { useState } from "react";

import type { Accounts } from "../account/account";
import { MeadowPage } from "../MeadowBackdrop/MeadowBackdrop";
import { MeadowCard, type MeadowCardGoogleAction } from "../MeadowBackdrop/MeadowCard/MeadowCard";
import { type AskingApp, handOverToApp, readAppRequest } from "./appRequest";

/** Where connecting has got to, once the page has a request it can answer. */
type Progress = "ready" | "pending" | "failed" | "sent";

type ConnectPageProps = {
  /** Signing in, or `null` on a build with no Firebase configuration. */
  accounts: Accounts | null;
  /** The page address's query, which carries the app's request. */
  search: string;
};

type CardText = {
  readonly title: string;
  readonly lede: string;
  readonly note: string;
  readonly action: "connect" | null;
};

/** How the page speaks of each app that asks: what it's called, how it asked, and how it went. */
const apps: Readonly<
  Record<AskingApp, { title: string; asked: string; back: string; failed: string }>
> = {
  terminal: {
    title: "Connect your terminal",
    asked:
      "Your terminal asked to join your crib as you. Only go on if you just ran punktown on this computer.",
    back: "You're signed in. Head back to your terminal.",
    failed: "That didn't go through. Try again.",
  },
  desktop: {
    title: "Sign in the PunkTown app",
    asked:
      "The PunkTown app asked to sign in as you. Only go on if you just pressed Continue with Google in it, on this computer.",
    back: "You're signed in. Head back to the PunkTown app.",
    failed: "That didn't go through. Try again.",
  },
  extension: {
    title: "Sign in PunkTown's extension",
    asked:
      "PunkTown's extension asked to sign in as you. Only go on if you just pressed Continue with Google in it, in this browser.",
    back: "You're signed in. Open PunkTown from your browser's toolbar.",
    failed:
      "The extension didn't answer. Check PunkTown's extension is on in this browser, then try again.",
  },
};

const textFor = (app: AskingApp, progress: Progress): CardText => {
  const { title, asked, back, failed } = apps[app];
  const notes: Readonly<Record<Progress, string>> = {
    ready: "",
    pending: "Finish with Google in the window that opened.",
    failed,
    sent: "",
  };

  return progress === "sent"
    ? { title, lede: back, note: "", action: null }
    : { title, lede: asked, note: notes[progress], action: "connect" };
};

const broken: CardText = {
  title: "Connect to PunkTown",
  lede: "This link didn't come from PunkTown on this computer. Start signing in there again for a fresh one.",
  note: "",
  action: null,
};

const unavailable: CardText = {
  title: "Connect to PunkTown",
  lede: "Signing in isn't set up on this build yet.",
  note: "",
  action: null,
};

/**
 * Where an app that can't sign in with Google itself sends someone to sign it
 * in: the terminal, the desktop app's window, or the extension. The app opens
 * this page saying where it can be reached; the page signs in with Google here
 * and hands the ID token back to it. The person presses the button themselves,
 * so a link from anywhere else can't sign an app in behind their back.
 */
export const ConnectPage = ({ accounts, search }: ConnectPageProps) => {
  const [progress, setProgress] = useState<Progress>("ready");
  const request = readAppRequest(search);
  const { title, lede, note, action } =
    accounts === null ? unavailable : request === null ? broken : textFor(request.app, progress);

  const connect = async (): Promise<void> => {
    if (accounts === null || request === null) {
      return;
    }

    setProgress("pending");

    try {
      await handOverToApp(request, await accounts.googleIdToken());
      setProgress("sent");
    } catch (error) {
      console.error("Connecting the app with Google didn't go through.", error);
      setProgress("failed");
    }
  };

  const button: MeadowCardGoogleAction | null =
    action === null
      ? null
      : { google: true, onPress: () => void connect(), disabled: progress === "pending" };

  return (
    <MeadowPage>
      <MeadowCard
        action={button}
        lede={lede}
        note={note}
        noteTone={action !== null && progress === "failed" ? "error" : undefined}
        title={title}
      />
    </MeadowPage>
  );
};
