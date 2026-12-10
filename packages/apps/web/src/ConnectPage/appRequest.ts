/**
 * The Cribbit apps that can't sign in with Google themselves, and so borrow
 * the browser: the terminal, and the desktop app's window.
 */
export type AskingApp = "terminal" | "desktop";

/**
 * What an app asks for when it opens this page: the port it is listening on,
 * on this computer, the code it will only accept back, and which app it is.
 * All three come in the page's address; the terminal, which came first, never
 * says which it is.
 */
export type AppRequest = {
  readonly port: number;
  readonly state: string;
  readonly app: AskingApp;
};

/** A code long and plain enough to be one an app made, not a stray word. */
const statePattern = /^[\w-]{16,128}$/;

/**
 * The app's request in `search`, or `null` if the address doesn't hold a
 * well-formed one. The port must be one a program may listen on, since the
 * token only ever goes to this computer.
 */
export const readAppRequest = (search: string): AppRequest | null => {
  const params = new URLSearchParams(search);
  const port = Number(params.get("port"));
  const state = params.get("state") ?? "";
  const app = params.get("app") ?? "terminal";

  if (
    !Number.isInteger(port) ||
    port < 1024 ||
    port > 65_535 ||
    !statePattern.test(state) ||
    (app !== "terminal" && app !== "desktop")
  ) {
    return null;
  }

  return { port, state, app };
};

/**
 * Posts Google's ID token to the app listening on this computer. It goes
 * as a form, so the browser navigates to the app's own page: nothing is
 * left in the address bar or history, and the browser asks no permission to
 * reach a local address, as it would for a script's request.
 */
export const handOverToApp = (request: AppRequest, idToken: string): void => {
  const form = document.createElement("form");

  form.method = "post";
  form.action = `http://127.0.0.1:${request.port}/callback`;
  form.hidden = true;

  for (const [name, value] of Object.entries({ state: request.state, idToken })) {
    const input = document.createElement("input");

    input.type = "hidden";
    input.name = name;
    input.value = value;
    form.append(input);
  }

  document.body.append(form);
  form.submit();
};
