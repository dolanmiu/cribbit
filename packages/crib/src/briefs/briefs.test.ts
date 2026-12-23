import { describe, expect, it } from "vitest";

import { sampleCrib } from "../sampleCrib.test-utils";
import { roleOf, type StoredBrief } from "./briefs";
import { mayDirect } from "./mayDirect";

const nowMs = 1_000_000_000;
const crib = sampleCrib();
const [critter] = crib.critters;

/** The sample crib with its first critter run by `uid`'s runner, which beat `quietMs` ago. */
const runBy = (uid: string, quietMs = 0) => ({
  critters: [{ ...critter, runner: "r" }],
  runners: [{ ...crib.runners[0], id: "r", uid, heartbeatAtMs: nowMs - quietMs }],
});
const by = (writtenBy: string): StoredBrief => ({
  critterId: critter.id,
  prompt: "Look after the calendar.",
  workstation: "computer",
  writtenBy,
});
const may = (from: ReturnType<typeof runBy>, brief: StoredBrief | null, uid: string) =>
  mayDirect(from, critter.id, brief, uid, nowMs);

describe("mayDirect", () => {
  it("leaves who a critter is to whoever runs it, whoever said it before", () => {
    expect(may(runBy("sam"), null, "sam")).toBe(true);
    expect(may(runBy("sam"), by("ada"), "sam")).toBe(true);
    expect(may(runBy("sam"), by("ada"), "ada")).toBe(false);
  });

  it("leaves it to whoever wrote it while nothing runs the critter", () => {
    const gone = runBy("sam", 60 * 60_000);

    expect(may(gone, by("ada"), "ada")).toBe(true);
    expect(may(gone, by("ada"), "sam")).toBe(false);
    expect(may(gone, null, "sam")).toBe(false);
  });
});

describe("roleOf", () => {
  it("names the critter, and says it has only its tools at a writing desk", () => {
    const atDesk = roleOf("Moss", { prompt: " Plan my week. ", workstation: "writing-desk" });
    const atComputer = roleOf("Moss", { prompt: "Plan my week.", workstation: "computer" });

    expect(atDesk).toMatch(/^You are Moss.*\n\nPlan my week\.\n\nYou work through the tools/s);
    expect(atComputer.endsWith("Plan my week.")).toBe(true);
  });
});
