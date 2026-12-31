import { describe, expect, it } from "vitest";

import { memorySettings } from "@punktown/models";

import { sampleCrib, sampleRunner } from "../sampleCrib.test-utils";
import { memoryOf, memoryProblem, ownMemory, type StoredMemory } from "./memories";

const nowMs = Date.now();

const memory = (more: Partial<StoredMemory> = {}): StoredMemory => ({
  critterId: "pip",
  text: "The boiler is serviced every March.",
  writtenBy: "uid-1",
  writtenAtMs: 1,
  ...more,
});

/** The sample crib, with Pip on `uid`'s terminal, or on nobody's. */
const cribRunBy = (uid: string | null) => {
  const crib = sampleCrib();

  return {
    runners: uid === null ? [] : [sampleRunner({ id: "terminal", kind: "cli", uid })],
    critters: crib.critters.map((critter) =>
      critter.id === "pip"
        ? { ...critter, home: "checkout", runner: uid === null ? null : "terminal" }
        : critter,
    ),
  };
};

describe("ownMemory", () => {
  it("is only what the critter's own person had it remember", () => {
    expect(ownMemory(memory(), "uid-1")).toBe("The boiler is serviced every March.");
    expect(ownMemory(memory(), "uid-2")).toBeNull();
    expect(ownMemory(memory({ text: " \n" }), "uid-1")).toBeNull();
    expect(ownMemory(null, "uid-1")).toBeNull();
  });
});

describe("memoryOf", () => {
  it("is what the critter goes by now, or while nobody runs it, what it last remembered", () => {
    const memories = [memory({ critterId: "fern", text: "Fern's own." }), memory()];

    expect(memoryOf(cribRunBy("uid-1"), memories, "pip", nowMs)).toEqual(memory());
    expect(memoryOf(cribRunBy(null), memories, "pip", nowMs)).toEqual(memory());
    expect(memoryOf(cribRunBy("uid-2"), memories, "pip", nowMs)).toBeNull();
  });

  it("is nothing once it's wiped, or before it remembers anything", () => {
    expect(memoryOf(cribRunBy("uid-1"), [memory({ text: "" })], "pip", nowMs)).toBeNull();
    expect(memoryOf(cribRunBy("uid-1"), [], "pip", nowMs)).toBeNull();
  });
});

describe("memoryProblem", () => {
  it("says how much too long a memory is", () => {
    expect(memoryProblem("x".repeat(memorySettings.textLength))).toBeNull();
    expect(memoryProblem("x".repeat(memorySettings.textLength + 1))).toContain(
      "at most 20,000 characters, and that's 20,001",
    );
  });
});
