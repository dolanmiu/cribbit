/**
 * What the terminal app asks for when it opens this page: the port it is
 * listening on, on this computer, and the code it will only accept back. Both
 * come in the page's address.
 */
export type TerminalRequest = {
  readonly port: number;
  readonly state: string;
};

/** A code long and plain enough to be one the terminal made, not a stray word. */
const statePattern = /^[\w-]{16,128}$/;

/**
 * The terminal's request in `search`, or `null` if the address doesn't hold a
 * well-formed one. The port must be one a program may listen on, since the
 * token only ever goes to this computer.
 */
export const readTerminalRequest = (search: string): TerminalRequest | null => {
  const params = new URLSearchParams(search);
  const port = Number(params.get("port"));
  const state = params.get("state") ?? "";

  if (!Number.isInteger(port) || port < 1024 || port > 65_535 || !statePattern.test(state)) {
    return null;
  }

  return { port, state };
};

/**
 * Posts Google's ID token to the terminal listening on this computer. It goes
 * as a form, so the browser navigates to the terminal's own page: nothing is
 * left in the address bar or history, and the browser asks no permission to
 * reach a local address, as it would for a script's request.
 */
export const handOverToTerminal = (request: TerminalRequest, idToken: string): void => {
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
