import { describe, expect, it } from "vitest";

import { calendarPage, wrapLines } from "./calendarPage";

/** Every character one unit wide, so widths are easy to reckon. */
const byLength = (line: string): number => line.length;

describe("calendarPage", () => {
  it("shows the player's own date, and what's on once an agent wires it up", () => {
    expect(calendarPage(new Date(2026, 11, 8), "Stand-up at 10")).toEqual({
      month: "Dec",
      day: 8,
      today: "Stand-up at 10",
    });
    expect(calendarPage(new Date(2026, 0, 31), "  ").today).toBeNull();
    expect(calendarPage(new Date(2026, 0, 31), null).today).toBeNull();
  });
});

describe("wrapLines", () => {
  it("fills each line with as many words as fit", () => {
    expect(wrapLines("Meeting at ten then lunch", 10, 3, byLength)).toEqual([
      "Meeting at",
      "ten then",
      "lunch",
    ]);
  });

  it("ends with an ellipsis when it runs over, and cuts a word too long for a line", () => {
    expect(wrapLines("one two three four five six", 9, 2, byLength)).toEqual(["one two", "three…"]);
    expect(wrapLines("Strangers", 8, 2, byLength)).toEqual(["Strange…"]);
  });
});
