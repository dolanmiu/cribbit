// @vitest-environment node
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { AgentKey } from "@punktown/crib/keys";

import { environmentWith, keyFile, keysFile } from "./keyFile";

let configDir: string;

beforeEach(async () => {
  configDir = await mkdtemp(join(tmpdir(), "punktown-keys-"));
});

afterEach(async () => {
  await rm(configDir, { recursive: true, force: true });
});

const work: AgentKey = { id: "work", name: "Work", agent: "claude", quota: null };
const play: AgentKey = {
  id: "play",
  name: "Play",
  agent: "gemini",
  quota: { limit: 5_000_000, unit: "tokens" },
};

describe("keyFile", () => {
  it("keeps keys in order, for their owner alone, and never lists them whole", async () => {
    const store = keyFile(configDir);

    expect(await store.list()).toEqual([]);
    await store.save([work], { work: "sk-work" });
    // The first keeps its key without being given it again.
    await store.save([play, work], { play: "g-play" });

    expect(await store.list()).toEqual([play, work]);
    expect((await stat(keysFile(configDir))).mode & 0o777).toBe(0o600);
    expect(await environmentWith(configDir, work, {})).toEqual({ ANTHROPIC_API_KEY: "sk-work" });
  });

  it("keeps no key it was never given", async () => {
    const store = keyFile(configDir);

    await expect(store.save([work])).rejects.toThrow("“Work” has no key to keep.");
    expect(await store.list()).toEqual([]);
  });

  it.each(["", "{", "null", "{}", '{"keys":[{"id":"work"}]}', '{"keys":[{"secret":"sk-hush"'])(
    "refuses a list it can't read (%j), rather than taking it for an empty one",
    async (text) => {
      await writeFile(keysFile(configDir), text);

      await expect(keyFile(configDir).list()).rejects.toThrow(
        /^This computer's list of API keys can't be read\.$/,
      );
      await expect(keyFile(configDir).save([work], { work: "sk" })).rejects.toThrow();
      expect(await readFile(keysFile(configDir), "utf8")).toBe(text);
    },
  );
});

describe("environmentWith", () => {
  it("puts the key ahead of any other way in the shell has", async () => {
    await keyFile(configDir).save([work], { work: "sk-work" });

    expect(
      await environmentWith(configDir, work, {
        PATH: "/bin",
        ANTHROPIC_API_KEY: "sk-shell",
        ANTHROPIC_AUTH_TOKEN: "token",
        CLAUDE_CODE_USE_BEDROCK: "1",
      }),
    ).toEqual({ PATH: "/bin", ANTHROPIC_API_KEY: "sk-work" });
  });

  it("gives a Gemini key a folder of its own, which goes when the key does", async () => {
    const store = keyFile(configDir);

    await store.save([play], { play: "g-play" });
    const { GEMINI_API_KEY, GEMINI_CLI_HOME = "" } = await environmentWith(configDir, play, {});
    const settings = join(GEMINI_CLI_HOME, ".gemini", "settings.json");

    expect(GEMINI_API_KEY).toBe("g-play");
    expect(GEMINI_CLI_HOME).toBe(join(configDir, "agent-homes", "play"));
    expect(JSON.parse(await readFile(settings, "utf8"))).toEqual({
      security: { auth: { selectedType: "gemini-api-key" } },
    });

    await store.save([]);
    await expect(stat(GEMINI_CLI_HOME)).rejects.toThrow("ENOENT");
  });

  it("has Codex use a key without keeping it, or passing it on to what it runs", async () => {
    const side: AgentKey = { id: "side", name: "Side", agent: "codex", quota: null };

    await keyFile(configDir).save([side], { side: "sk-side" });
    const environment = await environmentWith(configDir, side, {
      PATH: "/bin",
      OPENAI_API_KEY: "sk-shell",
      CODEX_HOME: "/home/pip/.codex",
      MODEL_PROVIDER: "elsewhere",
    });
    const home = join(configDir, "agent-homes", "side");

    expect(environment).toEqual({
      PATH: "/bin",
      CODEX_API_KEY: "sk-side",
      CODEX_HOME: home,
      DEFAULT_AUTH_REQUEST: '{"methodId":"api-key"}',
    });
    expect(await readFile(join(home, "config.toml"), "utf8")).toBe(
      [
        'cli_auth_credentials_store = "ephemeral"',
        "",
        "[features]",
        "shell_snapshot = false",
        "",
        "[shell_environment_policy]",
        'exclude = ["CODEX_API_KEY"]',
        "",
      ].join("\n"),
    );
  });

  it("starts nothing with a key that's gone", async () => {
    await expect(environmentWith(configDir, work, {})).rejects.toThrow(
      "“Work” was taken away before its agent could start.",
    );
  });
});
