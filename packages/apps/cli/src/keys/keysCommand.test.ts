// @vitest-environment node
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AgentKey } from "@punktown/crib/keys";
import { ledgerIn } from "@punktown/crib/spending";

import { spendingFiles, spendingFolder } from "../spending/spendingFiles";
import { environmentWith, keyFile } from "./keyFile";
import { type KeysAction, runKeysCommand } from "./keysCommand";
import { readKeysCommand } from "./readKeysCommand";

let configDir: string;

beforeEach(async () => {
  configDir = await mkdtemp(join(tmpdir(), "punktown-keys-"));
});

afterEach(async () => {
  await rm(configDir, { recursive: true, force: true });
});

const ledger = () => ledgerIn(spendingFiles(spendingFolder(configDir)));

/** Runs `punktown keys` as typed, answering its question with `secret`. */
const run = async (typed: string, secret: string | null = "sk-1") => {
  const said: string[] = [];
  const askSecret = vi.fn(async () => secret);
  const code = await runKeysCommand(
    readKeysCommand(typed.split(" ").filter(Boolean)) as KeysAction,
    {
      store: keyFile(configDir),
      ledger: ledger(),
      askSecret,
      now: () => Date.UTC(2026, 11, 29),
      print: (line) => said.push(line),
    },
  );

  return { code, said: said.join("\n"), askSecret };
};

const paid = async ({ id, name, agent }: AgentKey, amount: number | null, tokens: number) =>
  ledger().add({
    atMs: Date.UTC(2026, 11, 20),
    cribId: "crib-1",
    critterId: "pip",
    critter: "Pip",
    agent,
    kind: "task",
    key: { id, name },
    spent: { seconds: 60, tokens, cost: amount === null ? null : { amount, currency: "USD" } },
  });

describe("punktown keys", () => {
  it("adds a key without ever printing it, and says how to set its quota", async () => {
    const { code, said, askSecret } = await run("add claude Side project", " sk-hush \n");
    const [key] = await keyFile(configDir).list();

    expect(code).toBe(0);
    expect(askSecret).toHaveBeenCalledExactlyOnceWith("Claude API key (it won't show): ");
    expect(said).toBe(
      "Added “Side project” for Claude, on this computer only. It has no quota yet: set one " +
        'in dollars, such as 20, with punktown keys quota "Side project" <amount>.',
    );
    expect(key).toMatchObject({ name: "Side project", agent: "claude", quota: null });
    expect(await environmentWith(configDir, key, {})).toEqual({ ANTHROPIC_API_KEY: "sk-hush" });
  });

  it("adds nothing without a key, or under a name that's taken", async () => {
    expect(await run("add claude Work", null)).toMatchObject({
      code: 1,
      said: "Nothing was added.",
    });
    expect(await run("add claude Work", "")).toMatchObject({ code: 1, said: "Paste the API key." });
    await run("add claude Work");

    const again = await run("add gemini work");

    expect(again).toMatchObject({ code: 1, said: "There's already a key called “work”." });
    expect(again.askSecret).not.toHaveBeenCalled();
    expect(await keyFile(configDir).list()).toHaveLength(1);
  });

  it("lists how far through its quota each key is, in the order they're used", async () => {
    expect((await run("")).said).toMatch(/^No API keys are added here/);

    await run("add claude Work");
    await run("add claude Home");
    await run("add gemini Play");
    await run("quota Work $20");
    await run("quota Home 10");
    await run("quota Play 5M");
    const [work, home, play] = await keyFile(configDir).list();

    await paid(work, 20.5, 900_000);
    await paid(home, 8.5, 400_000);
    await paid(play, null, 1_200_000);

    expect((await run("")).said.split("\n")).toEqual([
      "API keys here, used in this order, and what each has been used for in December 2026:",
      "  Work  Claude  $20.50 of $20.00, 102% (used up)",
      "  Home  Claude  $8.50 of $10.00, 85% (nearly gone)",
      "  Play  Gemini  1.2M tokens of 5M tokens, 24%",
    ]);
  });

  it("sets a quota in what the agent counts in, or takes it off", async () => {
    await run("add gemini Play");

    expect(await run("quota Play $20")).toMatchObject({
      code: 1,
      said:
        "Give the quota in tokens, such as 5M, since Gemini doesn't say what its work costs, " +
        "or off for none.",
    });
    expect((await run("quota Play 5M")).said).toBe("“Play” may be used for 5M tokens a month.");
    expect((await run("quota Play off")).said).toBe("“Play” has no quota.");
    expect(await keyFile(configDir).list()).toMatchObject([{ quota: null }]);
  });

  it("uses one first, and forgets one", async () => {
    await run("add claude Work");
    await run("add claude Home");

    expect((await run("first home")).said).toBe("“Home” is used before any other Claude key.");
    expect((await run("remove Work")).said).toMatch(/^Forgot “Work”\. It still works elsewhere/);
    expect(await keyFile(configDir).list()).toMatchObject([{ name: "Home" }]);
    expect(await run("remove Work")).toMatchObject({
      code: 1,
      said: "There's no key called “Work”. Run punktown keys to list them.",
    });
  });
});

describe("readKeysCommand", () => {
  it.each([
    ["add", /^Say which agent it's for \(claude, codex or gemini\)/],
    ["add qwen Work", /^Say which agent it's for/],
    ["add claude", /^Say which agent it's for/],
    ["quota Work", /^Say which key, and its quota/],
    ["first", /^Say which key/],
    ["remove", /^Say which key/],
    ["spend", /^Say what to do/],
  ])("says what's missing from %j", (typed, message) => {
    expect(readKeysCommand(typed.split(" "))).toMatch(message);
  });
});
