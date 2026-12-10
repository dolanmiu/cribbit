import { invoke, isTauri } from "@tauri-apps/api/core";

/**
 * Whether the web app is running in the desktop app's window rather than a
 * browser tab. The two differ only where a window can't do what a tab can:
 * signing in with Google, and knowing the web app's public address.
 */
export const inDesktopApp = (): boolean => isTauri();

/**
 * Gets Google's ID token by signing in through the person's own browser, for a
 * window Google won't show its sign-in in. The desktop app listens on this
 * computer, opens `webUrl`'s connect page, and hands back the token the page
 * posts to it, as the terminal does.
 *
 * Asking again while a sign-in is waiting reopens the browser on that same
 * sign-in rather than starting another, so someone who closed its tab gets it
 * back, and both askers get the one token.
 */
export const createBrowserSignIn = (webUrl: string): (() => Promise<string>) => {
  let waiting: Promise<string> | null = null;

  return () => {
    if (waiting !== null) {
      void invoke("reopen_browser_sign_in");

      return waiting;
    }

    waiting = invoke<string>("sign_in_through_browser", { webUrl }).finally(() => {
      waiting = null;
    });

    return waiting;
  };
};
