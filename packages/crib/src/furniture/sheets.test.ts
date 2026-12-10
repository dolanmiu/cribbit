import { describe, expect, it } from "vitest";

import type { StandingPiece } from "../firestore/furnitureStore";
import {
  asksToFile,
  copySheetAgainTitle,
  fileCopyTitle,
  type Sheet,
  sheetProblem,
  sheetsDue,
  sheetsIn,
} from "./sheets";

const hour = 60 * 60_000;

const sheet = (id: string, changes: Partial<Sheet> = {}): Sheet => ({
  id,
  furnitureId: "cabinet",
  title: id,
  text: "",
  keptIn: null,
  critterId: "pip",
  writtenAtMs: 0,
  ...changes,
});

const cabinet: StandingPiece = {
  id: "cabinet",
  kind: "filing-cabinet",
  at: { x: 0, z: 0 },
  rotation: 0,
};

describe("sheets", () => {
  it("reads a piece's sheets by title, leaving other pieces'", () => {
    const sheets = [
      sheet("b", { title: "Releasing" }),
      sheet("a", { title: "Onboarding" }),
      sheet("c", { furnitureId: "other" }),
    ];

    expect(sheetsIn("cabinet", sheets).map(({ title }) => title)).toEqual([
      "Onboarding",
      "Releasing",
    ]);
  });

  it("asks for a title, and a sheet short enough to read whole", () => {
    expect(sheetProblem({ title: " ", text: "" })).toBe("Give it a title of 1 to 200 characters.");
    expect(sheetProblem({ title: "Notes", text: "x".repeat(20_001) })).toBe(
      "A sheet holds at most 20000 characters: split it in two.",
    );
    expect(sheetProblem({ title: "Notes", text: "Fine" })).toBeNull();
  });

  it("tells a task filing a copy, or copying one again, from others", () => {
    expect(asksToFile(fileCopyTitle("cabinet", "https://notion.so/x"), "cabinet")).toBe(true);
    expect(asksToFile(fileCopyTitle("other", "https://notion.so/x"), "cabinet")).toBe(false);
    expect(asksToFile(copySheetAgainTitle("s1"), "cabinet", "s1")).toBe(true);
    expect(asksToFile(copySheetAgainTitle("s2"), "cabinet", "s1")).toBe(false);
  });

  it("asks the critter that copies a sheet to copy it again, in a piece still standing", () => {
    const kept = {
      where: "https://www.notion.so/Releasing",
      wiring: "Notion",
      everyMinutes: 60,
      critterId: "pip",
    };
    const due = (sheets: Sheet[], furniture = [cabinet]) =>
      sheetsDue({
        furniture,
        sheets,
        tasks: [],
        critterId: "pip",
        nowMs: 2 * hour,
        lastAsked: new Map(),
      });

    expect(due([sheet("s1", { keptIn: kept }), sheet("s2")])).toEqual([
      { key: "s1 sheet", title: copySheetAgainTitle("s1") },
    ]);
    expect(due([sheet("s1", { keptIn: kept })], [])).toEqual([]);
    expect(due([sheet("s1", { keptIn: { ...kept, critterId: "bramble" } })])).toEqual([]);
  });
});
