// @vitest-environment node
import { PassThrough } from "node:stream";
import { describe, expect, it, vi } from "vitest";

import { askSecret } from "./askSecret";

/** A terminal's keyboard, or a pipe, and what's shown on screen. */
const terminal = (isTTY: boolean) => {
  const setRawMode = vi.fn();
  const input = Object.assign(new PassThrough(), { isTTY, setRawMode });
  const output = new PassThrough();
  const shown: string[] = [];

  output.setEncoding("utf8").on("data", (text: string) => shown.push(text));

  return { input, setRawMode, shown, asked: askSecret("Key: ", input, output) };
};

describe("askSecret", () => {
  it("takes what's typed or pasted without ever showing it", async () => {
    const { input, setRawMode, shown, asked } = terminal(true);

    input.write("\u001b[200~sk-1234\u001b[201~");
    input.write("\u007f5\r");

    expect(await asked).toBe("sk-1235");
    expect(shown.join("")).toBe("Key: \n");
    expect(setRawMode.mock.calls).toEqual([[true], [false]]);
  });

  it("gives up on Ctrl+C", async () => {
    const { input, setRawMode, asked } = terminal(true);

    input.write("sk-\u0003");

    expect(await asked).toBeNull();
    expect(setRawMode).toHaveBeenLastCalledWith(false);
  });

  it("reads a key piped in", async () => {
    const { input, shown, asked } = terminal(false);

    input.end("sk-piped\n");

    expect(await asked).toBe("sk-piped");
    expect(shown).toEqual([]);
  });
});
