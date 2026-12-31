import { describe, expect, it } from "vitest";

import type { FurnitureKind } from "@punktown/models";

import type { StandingPiece } from "../runningCrib";
import { sampleMinute } from "../sampleCrib.test-utils";
import { freeChoices } from "./freeChoices";

const full = { hunger: 90, energy: 90, fun: 90, social: 90, hygiene: 90, comfort: 90 };
const pip = { id: "pip" };

const standing = (...kinds: FurnitureKind[]): StandingPiece[] =>
  kinds.map((kind, index) => ({ id: `${kind}-${index}`, kind, at: { x: 0, z: 0 }, rotation: 0 }));

/** What Pip could do in a crib furnished with `kinds`, in words. */
const could = (kinds: FurnitureKind[], levels = full, larder = {}): string[] =>
  freeChoices({ furniture: standing(...kinds), larder }, pip, { levels }, sampleMinute, []).map(
    ({ words }) => words,
  );

describe("freeChoices", () => {
  it("offers what the household has built, once for each thing to do", () => {
    expect(could(["tv", "tv", "sofa", "armchair", "calendar", "bathtub", "rug"])).toEqual([
      "Watching the television",
      "Sitting on the sofa",
      "Sitting in the armchair",
      "Having a bath",
      "Pottering about the garden",
    ]);
  });

  it("never offers the pieces work is done at", () => {
    expect(could(["calendar", "kanban-board", "whiteboard", "workbench", "letterbox"])).toEqual([
      "Pottering about the garden",
    ]);
  });

  it("sends it out into the meadow for what nothing is built for, where it's worth the walk", () => {
    const tired = { ...full, energy: 40, fun: 40 };

    expect(could([], tired)).toHaveLength(3);
    expect(could([], tired)).toContain("Taking a nap");
    expect(could(["tv"], tired)).toEqual([
      "Watching the television",
      "Taking a nap",
      "Pottering about the garden",
    ]);
    expect(could([])).toEqual(["Pottering about the garden"]);
  });

  it("offers a meal only when there's one to make", () => {
    expect(could(["fridge"])).not.toContain("Cooking something");
  });

  it("offers a chat with each neighbour there is to chat to", () => {
    const choices = freeChoices(
      { furniture: [], larder: {} },
      pip,
      { levels: full },
      sampleMinute,
      [{ id: "bramble", name: "Bramble" }],
    );

    expect(choices[0]).toEqual({
      kind: "chat",
      critterId: "bramble",
      words: "Chatting with Bramble",
    });
  });
});
