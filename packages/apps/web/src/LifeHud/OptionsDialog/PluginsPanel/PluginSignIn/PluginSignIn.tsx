import { useEffect, useState } from "react";

import { Badge } from "@punktown/core/ui/components/badge";
import { Button } from "@punktown/core/ui/components/button";
import type { StoredPlugin } from "@punktown/crib/firestore";

import type { PluginSignInsHere, PluginStanding } from "../../../../checkouts/thisComputer";

type Shown = PluginStanding | "checking" | "signingIn";

type PluginSignInProps = {
  readonly plugin: Pick<StoredPlugin, "name" | "url">;
  readonly signIns: PluginSignInsHere;
};

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

/**
 * Where this computer stands with one plugin, in the desktop app, and a way
 * to sign in to it or out of it here, so its agents get the plugin without
 * anyone needing a terminal. Signing in happens in the person's browser.
 */
export const PluginSignIn = ({ plugin, signIns }: PluginSignInProps) => {
  const [shown, setShown] = useState<Shown>("checking");
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let live = true;

    signIns.standing(plugin.url).then(
      (standing) => live && setShown(standing),
      // Not knowing, it offers the sign-in, which says if it's needed.
      () => live && setShown("needsSignIn"),
    );

    return () => {
      live = false;
    };
  }, [plugin.url, signIns]);

  const signIn = (): void => {
    setProblem(null);
    setShown("signingIn");
    signIns.signIn(plugin.url).then(
      () => setShown("signedIn"),
      (error: unknown) => {
        setProblem(messageOf(error));
        setShown("needsSignIn");
      },
    );
  };

  const signOut = (): void => {
    setProblem(null);
    signIns.signOut(plugin.url).then(
      () => setShown("needsSignIn"),
      () => setProblem("That didn't sign out. Try again."),
    );
  };

  return (
    <>
      {shown === "checking" && <Badge variant="outline">Checking…</Badge>}
      {shown === "needsNone" && <Badge variant="outline">Needs no sign-in</Badge>}
      {shown === "signedIn" && (
        <>
          <Badge variant="outline">Signed in here</Badge>
          <Button
            aria-label={`Sign out of ${plugin.name}`}
            onClick={signOut}
            size="sm"
            variant="ghost"
          >
            Sign out
          </Button>
        </>
      )}
      {(shown === "needsSignIn" || shown === "signingIn") && (
        <Button
          aria-label={`Sign in to ${plugin.name}`}
          disabled={shown === "signingIn"}
          onClick={signIn}
          size="sm"
          variant="outline"
        >
          {shown === "signingIn" ? "Finish in your browser…" : "Sign in"}
        </Button>
      )}
      {problem !== null && (
        <p className="options-panel__note" role="alert">
          {problem}
        </p>
      )}
    </>
  );
};
