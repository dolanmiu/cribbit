import {
  type ExtensionSignIn,
  extensionSignInKind,
  type ExtensionSignInReply,
} from "@punktown/core/domain";

/**
 * The PunkTown apps that can't sign in with Google themselves, and so borrow
 * the browser: the terminal, the desktop app's window, and the extension.
 */
export type AskingApp = "terminal" | "desktop" | "extension";

/**
 * What an app asks for when it opens this page, all of it in the page's
 * address: which app it is, the code it will only accept back, and where the
 * token goes. The terminal and the desktop app listen on a port on this
 * computer; the extension, which can't, is reached by its id in this browser.
 * The terminal, which came first, never says which app it is.
 */
export type AppRequest =
  | {
      readonly app: "terminal" | "desktop";
      readonly state: string;
      readonly port: number;
    }
  | {
      readonly app: "extension";
      readonly state: string;
      readonly extensionId: string;
    };

/** A code long and plain enough to be one an app made, not a stray word. */
const statePattern = /^[\w-]{16,128}$/;

/** How Chrome writes an extension's id: 32 letters from a to p. */
const extensionIdPattern = /^[a-p]{32}$/;

/**
 * The app's request in `search`, or `null` if the address doesn't hold a
 * well-formed one. A port must be one a program may listen on, since the
 * token only ever goes to this computer.
 */
export const readAppRequest = (search: string): AppRequest | null => {
  const params = new URLSearchParams(search);
  const state = params.get("state") ?? "";
  const app = params.get("app") ?? "terminal";

  if (!statePattern.test(state)) {
    return null;
  }

  if (app === "extension") {
    const extensionId = params.get("extension") ?? "";

    return extensionIdPattern.test(extensionId) ? { app, state, extensionId } : null;
  }

  const port = Number(params.get("port"));

  if (
    !Number.isInteger(port) ||
    port < 1024 ||
    port > 65_535 ||
    (app !== "terminal" && app !== "desktop")
  ) {
    return null;
  }

  return { app, state, port };
};

/**
 * Posts Google's ID token to the app listening on this computer. It goes
 * as a form, so the browser navigates to the app's own page: nothing is
 * left in the address bar or history, and the browser asks no permission to
 * reach a local address, as it would for a script's request.
 */
const postToListeningApp = (port: number, state: string, idToken: string): void => {
  const form = document.createElement("form");

  form.method = "post";
  form.action = `http://127.0.0.1:${port}/callback`;
  form.hidden = true;

  for (const [name, value] of Object.entries({ state, idToken })) {
    const input = document.createElement("input");

    input.type = "hidden";
    input.name = name;
    input.value = value;
    form.append(input);
  }

  document.body.append(form);
  form.submit();
};

/** The part of Chrome's extension messaging a web page sees. */
type ExtensionRuntime = {
  readonly lastError?: unknown;
  sendMessage(extensionId: string, message: unknown, reply: (answer: unknown) => void): void;
};

/**
 * Chrome's messaging, which a page only has when an installed extension lists
 * the page's site as one it takes messages from.
 */
const extensionRuntime = (): ExtensionRuntime | undefined => {
  const runtime = (globalThis as { chrome?: { runtime?: Partial<ExtensionRuntime> } }).chrome
    ?.runtime;

  return typeof runtime?.sendMessage === "function" ? (runtime as ExtensionRuntime) : undefined;
};

const signedIn = (answer: unknown): boolean => {
  return (answer as Partial<ExtensionSignInReply> | undefined)?.signedIn === true;
};

/**
 * Hands Google's ID token to PunkTown's extension in this browser, which
 * answers once it has signed in with it. Chrome tells the extension which
 * site sent it, and the extension checks that and its code before believing
 * it. It fails if no extension with that id answers, or it turns the token
 * down.
 */
const sendToExtension = (extensionId: string, state: string, idToken: string): Promise<void> => {
  const runtime = extensionRuntime();
  const message: ExtensionSignIn = { kind: extensionSignInKind, state, idToken };

  return new Promise((resolve, reject) => {
    if (runtime === undefined) {
      reject(new Error("No extension takes messages from this site."));
      return;
    }

    runtime.sendMessage(extensionId, message, (answer) => {
      if (runtime.lastError === undefined && signedIn(answer)) {
        resolve();
      } else {
        reject(new Error("The extension didn't take the sign-in."));
      }
    });
  });
};

/** Gives Google's ID token to the app that asked for it, however that app is reached. */
export const handOverToApp = async (request: AppRequest, idToken: string): Promise<void> => {
  if (request.app === "extension") {
    await sendToExtension(request.extensionId, request.state, idToken);
  } else {
    postToListeningApp(request.port, request.state, idToken);
  }
};
