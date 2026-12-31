import type { Readable, Writable } from "node:stream";

/** A terminal's keyboard, or whatever was piped in place of it. */
export type SecretInput = Readable & {
  readonly isTTY?: boolean;
  readonly setRawMode?: (raw: boolean) => unknown;
};

const enter = /[\r\n]/;
const ctrlC = "\u0003";
const backspaces: readonly string[] = ["\u007f", "\b"];
/** What a terminal wraps a paste in, which isn't part of it. */
const pasteMarks: readonly string[] = ["\u001b[200~", "\u001b[201~"];

const withoutMarks = (chunk: string): string =>
  pasteMarks.reduce((text, mark) => text.replaceAll(mark, ""), chunk);

/** Everything piped in, such as `pbpaste | punktown keys add claude Work`. */
const readPiped = async (input: SecretInput): Promise<string> => {
  const chunks: string[] = [];

  for await (const chunk of input) {
    chunks.push(String(chunk));
  }

  return chunks.join("").trim();
};

/**
 * Asks for an API key without showing it as it's typed or pasted, so it's
 * never left on screen. It's never taken as an argument, which the shell
 * would keep in its history. Nothing if the person presses Ctrl+C.
 */
export const askSecret = async (
  question: string,
  input: SecretInput = process.stdin,
  output: Writable = process.stderr,
): Promise<string | null> => {
  input.setEncoding("utf8");

  if (input.isTTY !== true) {
    return readPiped(input);
  }

  output.write(question);
  input.setRawMode?.(true);
  input.resume();

  return new Promise((resolve) => {
    let typed = "";
    const finish = (answer: string | null): void => {
      input.off("data", hear);
      input.setRawMode?.(false);
      input.pause();
      output.write("\n");
      resolve(answer);
    };
    const hear = (chunk: string): void => {
      for (const character of withoutMarks(chunk)) {
        if (character === ctrlC) {
          return finish(null);
        }

        if (enter.test(character)) {
          return finish(typed.trim());
        }

        typed = backspaces.includes(character) ? typed.slice(0, -1) : typed + character;
      }
    };

    input.on("data", hear);
  });
};
