import { describe, expect, it } from "vitest";

import {
  agentKeyFrom,
  keyedAgents,
  keyNamed,
  quotaFrom,
  quotaUnitOf,
  usedFirst,
  whyNotNamed,
  whyNotSecret,
  withQuota,
} from "./agentKeys";
import { keyWith } from "./keys.test-utils";
import { keyUseOf } from "./keyUse";

describe("agentKeyFrom", () => {
  it("reads a key without the key itself, or anything else kept with it", () => {
    expect(agentKeyFrom({ ...keyWith(), secret: "sk-1", extra: true })).toEqual(keyWith());
    expect(agentKeyFrom(keyWith({ quota: null }))).toEqual(keyWith({ quota: null }));
  });

  it.each([
    null,
    "sk-1",
    {},
    { ...keyWith(), id: "../elsewhere" },
    { ...keyWith(), id: "" },
    { ...keyWith(), quota: undefined },
    { ...keyWith(), quota: { limit: 0, unit: "USD" } },
    { ...keyWith(), quota: { limit: "20", unit: "USD" } },
    { ...keyWith(), quota: { limit: 20, unit: "EUR" } },
  ])("refuses %j, rather than spending without its quota", (value) => {
    expect(() => agentKeyFrom(value)).toThrow("can't be read");
  });
});

describe("quotaFrom", () => {
  it.each([
    ["20", "USD", 20],
    [" $12.50 ", "USD", 12.5],
    ["1,000", "USD", 1000],
    ["5M", "tokens", 5_000_000],
    ["1.5m tokens", "tokens", 1_500_000],
    ["500k", "tokens", 500_000],
    ["250,000", "tokens", 250_000],
  ] as const)("reads %j in %s", (text, unit, limit) => {
    expect(quotaFrom(text, unit)).toEqual({ limit, unit });
  });

  it.each([
    ["", "USD"],
    ["0", "USD"],
    ["-5", "USD"],
    ["5M", "USD"],
    ["12.345", "USD"],
    ["lots", "tokens"],
    ["$20", "tokens"],
    ["0.1", "tokens"],
  ] as const)("takes no quota from %j in %s", (text, unit) => {
    expect(quotaFrom(text, unit)).toBeNull();
  });
});

describe("the keys someone has", () => {
  const home = keyWith({ id: "home", name: "Home" });
  const keys = [keyWith(), home];

  it("finds one by name, whatever its case, and has no two of the same name", () => {
    expect(keyNamed(keys, " home ")).toBe(home);
    expect(keyNamed(keys, "Elsewhere")).toBeNull();
    expect(whyNotNamed(keys, "HOME")).toBe("There's already a key called “HOME”.");
    expect(whyNotNamed(keys, " ")).toMatch(/^Give the key a name/);
    expect(whyNotNamed(keys, "x".repeat(41))).toBe("Keep the name to 40 characters.");
    expect(whyNotNamed(keys, "Side project")).toBeNull();
  });

  it("puts one first, or changes its quota, and leaves the rest be", () => {
    expect(usedFirst(keys, "home")).toEqual([home, keyWith()]);
    expect(withQuota(keys, "home", null)).toEqual([keyWith(), { ...home, quota: null }]);
  });

  it("takes for a key only what could be one", () => {
    expect(whyNotSecret(" sk-1 ")).toBeNull();
    expect(whyNotSecret(" ")).toBe("Paste the API key.");
    expect(whyNotSecret("not a key")).toMatch(/has a space in it/);
  });
});

describe("the agents a key can be added for", () => {
  it("are those that can be told to use it, each counting in what it reports", () => {
    expect(keyedAgents.map(({ id }) => id)).toEqual(["claude", "codex", "gemini"]);
    expect(quotaUnitOf("claude")).toBe("USD");
    expect(quotaUnitOf("gemini")).toBe("tokens");
    expect(quotaUnitOf("codex")).toBe("tokens");
    expect(quotaUnitOf("qwen")).toBeNull();
  });

  it("are told which key, and never the key itself", () => {
    expect(keyUseOf(keyWith())).toEqual({
      id: "work",
      variable: "ANTHROPIC_API_KEY",
      without: expect.arrayContaining(["ANTHROPIC_AUTH_TOKEN"]),
      sets: {},
      home: null,
    });
    expect(() => keyUseOf(keyWith({ agent: "qwen" }))).toThrow("can't give a key to");
  });
});
